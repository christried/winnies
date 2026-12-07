#!/usr/bin/env bash
# Makes the Landing's hero clip and its poster inside the capture's container (#472, spec #456). `make.mjs` starts it
# with the repository at /src (read-only), a work folder at /work and the folder for the three files at /out.
#
# It builds the app from a copy of the source with made-up settings, serves the build, captures the frames
# (`capture.mjs`), encodes them to H.264 MP4 and VP9 WebM, takes the poster from frame 0, and then checks what the
# ticket asks for: the two videos together under 6 MB, silent, 1920 × 1080, and the poster equal to each one's first
# frame. A check that fails stops the script, and nothing is written to /out.
set -euo pipefail

SRC=/src
WORK=/work
OUT=/out
TMP=/tmp/hero-clip
FPS=30
# The dip at the clip's end, in seconds: out to the page's colour, and back in to frame 0, which makes the loop soft.
DIP=0.4
# Together under 6 MB (spec #456): each video gets a little under half.
EACH_MAX=2900000
SUM_MAX=6000000
# A lossy video's first frame never equals the poster to the byte: this is how alike they have to be (1 is identical).
POSTER_SSIM_MIN=0.97

step() { printf '\n== %s\n' "$1"; }

step "Copy the source"
mkdir -p "$WORK" "$TMP"
find "$WORK" -mindepth 1 -maxdepth 1 ! -name node_modules -exec rm -rf {} +
tar -C "$SRC" \
  --exclude=./node_modules --exclude=./.git --exclude=./.nuxt --exclude=./.output --exclude=./.cache \
  --exclude=./storybook-static --exclude=./test-results --exclude=./playwright-report --exclude='./.env*' \
  -cf - . | tar -C "$WORK" -xf -
cd "$WORK"

# Made-up settings, like the `e2e` job's: the signed-out Landing asks no database, no Discord and no Twitch.
export DATABASE_URL=postgres://placeholder:placeholder@localhost:5432/placeholder
export BETTER_AUTH_SECRET=winnies-clip-secret-not-a-secret-0123456789
export BETTER_AUTH_URL=http://localhost:3000
export DISCORD_CLIENT_ID=clip-discord-client-id
export DISCORD_CLIENT_SECRET=clip-discord-client-secret
export TWITCH_CLIENT_ID=clip-twitch-client-id
export TWITCH_CLIENT_SECRET=clip-twitch-client-secret
export NUXT_PUBLIC_APP_URL=http://localhost:3000
export NUXT_APP_SECRET=winnies-clip-app-secret-not-a-secret-0123456789
export NUXT_TELEMETRY_DISABLED=1

step "Install and build"
npm install --global --silent "$(node -p 'require("./package.json").packageManager')"
pnpm install --frozen-lockfile
pnpm build

step "Serve the build"
PORT=3000 HOST=127.0.0.1 node .output/server/index.mjs > "$TMP/server.log" 2>&1 &
SERVER=$!
trap 'kill "$SERVER" 2>/dev/null || true' EXIT
for _ in $(seq 1 60); do
  curl -fsS -o /dev/null http://127.0.0.1:3000/ 2> /dev/null && break
  sleep 0.5
done
curl -fsS -o /dev/null http://127.0.0.1:3000/ || { cat "$TMP/server.log"; echo "The built server did not come up."; exit 1; }

step "Capture the frames"
node scripts/hero-clip/capture.mjs http://127.0.0.1:3000/ "$TMP/frames"
kill "$SERVER" 2>/dev/null || true
FRAMES=$(find "$TMP/frames" -name "*.png" | wc -l)

step "Encode"
# The page's colour, as the capture read it.
PAGE=$(cat "$TMP/frames/page-colour.txt")
FADE_AT=$(node -p "($FRAMES / $FPS - $DIP).toFixed(4)")
# One picture for both encoders: the frames, the dip out, and frame 0 dipping back in. BT.709, as browsers read HD video.
GRAPH="[0:v]fade=t=out:st=$FADE_AT:d=$DIP:color=0x$PAGE[a];[1:v]fade=t=in:st=0:d=$DIP:color=0x$PAGE[b];[a][b]concat=n=2:v=1:a=0,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p[v]"
INPUTS=(-framerate "$FPS" -i "$TMP/frames/%04d.png" -loop 1 -framerate "$FPS" -t "$DIP" -i "$TMP/frames/0000.png")
COLOUR=(-colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv)

# Each encoder starts at a quality that looks clean and gives way in steps until its file fits. `worst` is the last
# `crf` its scale has (51 for x264, 63 for VP9): a clip that does not fit even there cannot fit, and the script says so
# and stops, where ffmpeg would refuse the next value with an error of its own.
encode() {
  local file=$1 crf=$2 worst=$3; shift 3
  while :; do
    ffmpeg -v error -y "${INPUTS[@]}" -filter_complex "$GRAPH" -map "[v]" -an "$@" -crf "$crf" "${COLOUR[@]}" "$file"
    local size
    size=$(stat -c %s "$file")
    echo "$(basename "$file") at crf $crf: $size bytes"
    [ "$size" -le "$EACH_MAX" ] && break
    if [ "$crf" -ge "$worst" ]; then
      echo "$(basename "$file") cannot fit under the limit: over $EACH_MAX bytes even at crf $worst, the encoder's last. Shorten the clip or raise EACH_MAX."
      exit 1
    fi
    crf=$((crf + 2))
    [ "$crf" -gt "$worst" ] && crf=$worst
  done
}
encode "$TMP/hero.mp4" 20 51 -c:v libx264 -preset veryslow -profile:v high -movflags +faststart
encode "$TMP/hero.webm" 30 63 -c:v libvpx-vp9 -b:v 0 -deadline good -cpu-used 2 -row-mt 1

# The poster is frame 0 of the capture.
ffmpeg -v error -y -i "$TMP/frames/0000.png" -q:v 3 -pix_fmt yuvj420p "$TMP/hero-poster.jpg"

step "Check"
MP4=$(stat -c %s "$TMP/hero.mp4")
WEBM=$(stat -c %s "$TMP/hero.webm")
POSTER=$(stat -c %s "$TMP/hero-poster.jpg")
SUM=$((MP4 + WEBM))
echo "hero.mp4 $MP4 + hero.webm $WEBM = $SUM bytes (under $SUM_MAX), hero-poster.jpg $POSTER bytes"
[ "$SUM" -lt "$SUM_MAX" ] || { echo "The two videos together are not under 6 MB."; exit 1; }

SSIMS=()
for video in hero.mp4 hero.webm; do
  [ "$(ffprobe -v error -select_streams v:0 -show_entries stream=width,height -of csv=p=0 "$TMP/$video")" = "1920,1080" ] \
    || { echo "$video is not 1920 × 1080."; exit 1; }
  [ -z "$(ffprobe -v error -select_streams a -show_entries stream=index -of csv=p=0 "$TMP/$video")" ] \
    || { echo "$video has an audio track."; exit 1; }
  # The video's first frame against the poster, both as the browser shows them.
  ssim=$(ffmpeg -v info -i "$TMP/$video" -i "$TMP/hero-poster.jpg" -filter_complex "[0:v]trim=end_frame=1,format=gbrp[a];[1:v]format=gbrp[b];[a][b]ssim" -f null - 2>&1 | grep -o 'All:[0-9.]*' | cut -d: -f2)
  echo "$video: the first frame against the poster, SSIM $ssim"
  node -e "process.exit($ssim >= $POSTER_SSIM_MIN ? 0 : 1)" || { echo "The poster is not $video's first frame."; exit 1; }
  SSIMS+=("$ssim")
done
DURATION=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$TMP/hero.mp4")

step "Hand over"
cp "$TMP/hero.mp4" "$TMP/hero.webm" "$TMP/hero-poster.jpg" "$OUT/"
# What was made and measured, for tests/build/hero-clip.test.ts: a file changed by hand no longer has its hash.
node - "$TMP" "$OUT/clip.json" "$DURATION" "${SSIMS[@]}" <<'NODE'
const { createHash } = require("node:crypto");
const { readFileSync, writeFileSync } = require("node:fs");
const [dir, to, duration, mp4Ssim, webmSsim] = process.argv.slice(2);
const file = (name) => {
  const bytes = readFileSync(`${dir}/${name}`);
  return { bytes: bytes.length, sha256: createHash("sha256").update(bytes).digest("hex") };
};
writeFileSync(to, `${JSON.stringify({
  seconds: Number(Number(duration).toFixed(2)),
  files: { "hero.mp4": file("hero.mp4"), "hero.webm": file("hero.webm"), "hero-poster.jpg": file("hero-poster.jpg") },
  posterAgainstFirstFrame: { "hero.mp4": Number(mp4Ssim), "hero.webm": Number(webmSsim) },
}, null, 2)}\n`);
NODE
echo "Done: hero.mp4, hero.webm and hero-poster.jpg, $DURATION s."
