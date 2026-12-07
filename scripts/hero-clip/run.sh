#!/usr/bin/env bash
# Makes the Landing's hero clip and its poster inside the capture's container (#472, spec #456; over real footage since
# #578, spec #565). `make.mjs` starts it with the repository at /src (read-only), a work folder at /work and the folder
# for the three files at /out.
#
# It builds the app from a copy of the source with made-up settings, serves the build, captures the Overlay's frames
# over a transparent background (`capture.mjs`), lays them over the cut of four game clips (`cuts.mjs`), encodes that
# to H.264 MP4 and VP9 WebM, and takes the poster from its frame 0. Then it checks what the tickets ask for: the two
# videos together under 6 MB, silent, 1920 × 1080, and the poster equal to each one's first frame. A check that fails
# stops the script, and nothing is written to /out.
set -euo pipefail

SRC=/src
WORK=/work
OUT=/out
TMP=/tmp/hero-clip
# Together under 6 MB (spec #456): each video gets a little under half.
EACH_MAX=2900000
SUM_MAX=6000000
# A lossy video's first frame never equals the poster to the byte: this is how alike they have to be (1 is identical).
# Over real footage (#578) even a near-lossless first frame measures about 0.975 against the JPEG poster, and VP9's at
# the clip's bit rate about 0.96; the page's flat colours alone (#472) measured 0.98.
POSTER_SSIM_MIN=0.95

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
# The frames over the footage's cuts, hard cuts and a hard loop, as one picture for both encoders. BT.709, as browsers
# read HD video. No tags of the game clips reach the videos (`-map_metadata -1`). `cuts.mjs` prints ffmpeg's inputs,
# one a line, and the picture last.
mapfile -t INPUTS < <(node scripts/hero-clip/cuts.mjs "$WORK/app/assets/footage/footage.json" "$TMP/frames/%04d.png")
GRAPH="${INPUTS[-1]}"
unset "INPUTS[-1]"
COLOUR=(-colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv)

# Gameplay takes every bit it gets, so each encoder makes two passes at the bit rate that fills its share, and gives
# way in steps of 5% until its file fits. x264 spends more on frame 0 (`zones`), so the video starts as sharp as its
# poster. Below `FLOOR` kbit/s the clip cannot look right: the script says so and stops.
FPS=$(node --input-type=module -e 'import { FPS } from "/work/scripts/hero-clip/cuts.mjs"; console.log(FPS)')
SECONDS_LONG=$(node -p "($FRAMES / $FPS).toFixed(3)")
START_KBPS=$(node -p "Math.floor($EACH_MAX * 8 / $SECONDS_LONG / 1000 * 0.97)")
FLOOR=500
encode() {
  local file=$1; shift
  local kbps=$START_KBPS
  while :; do
    ffmpeg -v error -y "${INPUTS[@]}" -filter_complex "$GRAPH" -map "[v]" -map_metadata -1 -an "$@" -b:v "${kbps}k" -pass 1       -passlogfile "$TMP/pass" "${COLOUR[@]}" -f null /dev/null
    ffmpeg -v error -y "${INPUTS[@]}" -filter_complex "$GRAPH" -map "[v]" -map_metadata -1 -an "$@" -b:v "${kbps}k" -pass 2       -passlogfile "$TMP/pass" "${COLOUR[@]}" "$file"
    local size
    size=$(stat -c %s "$file")
    echo "$(basename "$file") at $kbps kbit/s: $size bytes"
    [ "$size" -le "$EACH_MAX" ] && break
    kbps=$((kbps * 95 / 100))
    if [ "$kbps" -lt "$FLOOR" ]; then
      echo "$(basename "$file") cannot fit under the limit: over $EACH_MAX bytes even near $FLOOR kbit/s. Shorten the clip or raise EACH_MAX."
      exit 1
    fi
  done
}
encode "$TMP/hero.mp4" -c:v libx264 -preset veryslow -profile:v high -x264-params zones=0,0,q=18 -movflags +faststart
encode "$TMP/hero.webm" -c:v libvpx-vp9 -deadline good -cpu-used 2 -row-mt 1

# The poster is frame 0 of the picture: the Overlay over Fortnite's first frame.
ffmpeg -v error -y "${INPUTS[@]}" -filter_complex "$GRAPH" -map "[v]" -frames:v 1 -q:v 3 -pix_fmt yuvj420p "$TMP/hero-poster.jpg"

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
node --input-type=module - "$TMP" "$OUT/clip.json" "$DURATION" "${SSIMS[@]}" <<'NODE'
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import process from "node:process";
import { committedCuts, FPS } from "/work/scripts/hero-clip/cuts.mjs";

const [dir, to, duration, mp4Ssim, webmSsim] = process.argv.slice(2);
const file = (name) => {
  const bytes = readFileSync(`${dir}/${name}`);
  return { bytes: bytes.length, sha256: createHash("sha256").update(bytes).digest("hex") };
};
writeFileSync(to, `${JSON.stringify({
  seconds: Number(Number(duration).toFixed(2)),
  cuts: committedCuts("/work/app/assets/footage/footage.json").map(cut => ({ game: cut.game, from: cut.at / FPS, seconds: cut.frames / FPS })),
  files: { "hero.mp4": file("hero.mp4"), "hero.webm": file("hero.webm"), "hero-poster.jpg": file("hero-poster.jpg") },
  posterAgainstFirstFrame: { "hero.mp4": Number(mp4Ssim), "hero.webm": Number(webmSsim) },
}, null, 2)}\n`);
NODE
echo "Done: hero.mp4, hero.webm and hero-poster.jpg, $DURATION s."
