#!/usr/bin/env bash
# Makes the Landing's hero clip and its poster inside the capture's container (#472, spec #456; over real footage since
# #578, spec #565). `make.mjs` starts it with the repository at /src (read-only), the maintainer's source clips at
# /sources (read-only), a work folder at /work and `public/hero` at /out.
#
# It builds the app from a copy of the source with made-up settings, serves the build, captures the Overlay's frames
# over a transparent background (`capture.mjs`), lays them over the cut of four source clips (`cuts.mjs`) into one
# near-lossless 1080p master, and encodes each video of `app/utils/hero-clip.ts` from that master at its size: a large
# screen's and a phone's, each as VP9 WebM and H.264 MP4. The poster is the master's frame 0. Then it checks
# what the tickets ask for: each video under its budget, silent, at its size, and the poster equal to its first frame. A
# check that fails stops the script, and nothing is written to /out.
set -euo pipefail

SRC=/src
SOURCES=/sources
WORK=/work
OUT=/out
TMP=/tmp/hero-clip
# Each video's budget is beside its size in `app/utils/hero-clip.ts` (#578). Each encoder aims a little under it.
AIM=0.9
# A lossy video's first frame never equals the poster to the byte: this is how alike they have to be (1 is identical),
# the video's first frame against the poster scaled to the video's size. Over busy gameplay VP9's first frame at these
# sizes measured 0.94 to 0.96 (x264 gets more for its frame 0 and measures about 0.97), so 0.93 is the bar; the flat
# colours of #472 measured 0.98, and the clip over the old 720p footage 0.96 and 0.97.
POSTER_SSIM_MIN=0.93

step() { printf '\n== %s\n' "$1"; }

step "Copy the source"
mkdir -p "$WORK" "$TMP"
find "$WORK" -mindepth 1 -maxdepth 1 ! -name node_modules -exec rm -rf {} +
tar -C "$SRC" \
  --exclude=./node_modules --exclude=./.git --exclude=./.nuxt --exclude=./.output --exclude=./.cache \
  --exclude=./storybook-static --exclude=./test-results --exclude=./playwright-report --exclude='./.env*' \
  -cf - . | tar -C "$WORK" -xf -
cd "$WORK"

step "Measure the source clips"
# Each clip's picture's own length: a source's sound can run longer than its picture. `cuts.mjs` refuses one that is
# shorter than its shot.
mapfile -t GAMES < <(node --input-type=module -e 'import { HERO_GAMES } from "/work/scripts/hero-clip/cuts.mjs"; console.log(HERO_GAMES.join("\n"))')
for game in "${GAMES[@]}"; do
  [ -f "$SOURCES/$game.mp4" ] || { echo "$game.mp4 is missing from the source folder."; exit 1; }
  printf '%s %s\n' "$game" "$(ffprobe -v error -select_streams v:0 -show_entries stream=duration -of csv=p=0 "$SOURCES/$game.mp4")"
done | node -e 'const lines = require("node:fs").readFileSync(0, "utf8").trim().split("\n"); console.log(JSON.stringify(Object.fromEntries(lines.map(line => { const [game, seconds] = line.split(" "); return [game, Number(Number(seconds).toFixed(3))]; }))))' > "$TMP/sources.json"
cat "$TMP/sources.json"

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

step "Lay the Overlay over the footage"
# The frames over the source clips' cuts, hard cuts and a hard loop, as one 1080p master that every video is encoded
# from, lossless but for the 4:2:0 every video has too. BT.709, as browsers read HD video. No tags of the source clips
# (a title can carry a player's name) reach the videos (`-map_metadata -1`). `cuts.mjs` prints ffmpeg's inputs, one a
# line, and the picture last.
mapfile -t INPUTS < <(node scripts/hero-clip/cuts.mjs "$SOURCES" "$TMP/sources.json" "$TMP/frames/%04d.png")
GRAPH="${INPUTS[-1]}"
unset "INPUTS[-1]"
COLOUR=(-colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv)
ffmpeg -v error -y "${INPUTS[@]}" -filter_complex "$GRAPH" -map "[v]" -map_metadata -1 -an \
  -c:v libx264 -preset ultrafast -qp 0 "${COLOUR[@]}" "$TMP/master.mkv"
# The poster is the master's frame 0: the Overlay over Fortnite's first frame.
ffmpeg -v error -y -i "$TMP/master.mkv" -frames:v 1 -q:v 3 -pix_fmt yuvj420p "$TMP/hero-poster.jpg"

step "Encode"
# Gameplay takes every bit it gets, so each encoder makes two passes at the bit rate that fills its aim, and gives way
# in steps of 5% until its file is under its budget. x264 spends more on frame 0 (`zones`), so its video starts as sharp
# as its poster; libvpx has no such setting. Below `FLOOR` kbit/s the clip cannot look right: the script says so and stops.
FPS=$(node --input-type=module -e 'import { FPS } from "/work/scripts/hero-clip/cuts.mjs"; console.log(FPS)')
SECONDS_LONG=$(node -p "($FRAMES / $FPS).toFixed(3)")
FLOOR=300
# The videos of `app/utils/hero-clip.ts`, for the record at the end, and one a line for the loops below: the file's
# name, its type, its width, its height and its budget in bytes.
node --input-type=module -e 'import { writeFileSync } from "node:fs"; import { HERO_VIDEOS } from "/work/app/utils/hero-clip.ts"; writeFileSync(process.argv[1], JSON.stringify(HERO_VIDEOS.map(video => ({ file: video.src.split("/").pop(), type: video.type, width: video.width, height: video.height, maxBytes: video.maxBytes }))))' "$TMP/videos.json"
mapfile -t VIDEOS < <(node -e 'for (const video of require(process.argv[1])) console.log(video.file, video.type, video.width, video.height, video.maxBytes)' "$TMP/videos.json")
encode() {
  local file=$1 type=$2 width=$3 height=$4 max=$5
  local codec kbps
  kbps=$(node -p "Math.floor($max * 8 / $SECONDS_LONG / 1000 * $AIM)")
  case $type in
    video/mp4) codec=(-c:v libx264 -preset veryslow -profile:v high -x264-params zones=0,0,q=16 -movflags +faststart) ;;
    video/webm) codec=(-c:v libvpx-vp9 -deadline good -cpu-used 1 -row-mt 1 -tile-columns 2 -auto-alt-ref 1 -lag-in-frames 25) ;;
    *) echo "$file is $type, which this script has no encoder for."; exit 1 ;;
  esac
  local scale=(-vf "scale=$width:$height:flags=lanczos")
  while :; do
    ffmpeg -v error -y -i "$TMP/master.mkv" "${scale[@]}" -map_metadata -1 -an "${codec[@]}" -b:v "${kbps}k" -pass 1 \
      -passlogfile "$TMP/pass-$file" "${COLOUR[@]}" -f null /dev/null
    ffmpeg -v error -y -i "$TMP/master.mkv" "${scale[@]}" -map_metadata -1 -an "${codec[@]}" -b:v "${kbps}k" -pass 2 \
      -passlogfile "$TMP/pass-$file" "${COLOUR[@]}" "$TMP/$file"
    local size
    size=$(stat -c %s "$TMP/$file")
    echo "$file at $kbps kbit/s: $size bytes"
    [ "$size" -lt "$max" ] && break
    kbps=$((kbps * 95 / 100))
    if [ "$kbps" -lt "$FLOOR" ]; then
      echo "$file cannot fit under its budget: over $max bytes even near $FLOOR kbit/s. Shorten the clip or raise the budget."
      exit 1
    fi
  done
}
for video in "${VIDEOS[@]}"; do
  # shellcheck disable=SC2086 -- the line is the name, the type, the width, the height and the budget
  encode $video &
done
wait

step "Check"
SSIMS=()
for video in "${VIDEOS[@]}"; do
  read -r file _ width height max <<< "$video"
  size=$(stat -c %s "$TMP/$file")
  echo "$file: $size bytes (under $max), $(node -p "Math.round($size * 8 / $SECONDS_LONG / 1000)") kbit/s"
  [ "$size" -lt "$max" ] || { echo "$file is not under its budget."; exit 1; }
  [ "$(ffprobe -v error -select_streams v:0 -show_entries stream=width,height -of csv=p=0 "$TMP/$file")" = "$width,$height" ] \
    || { echo "$file is not $width × $height."; exit 1; }
  [ -z "$(ffprobe -v error -select_streams a -show_entries stream=index -of csv=p=0 "$TMP/$file")" ] \
    || { echo "$file has an audio track."; exit 1; }
  # The video's first frame against the poster, both as the browser shows them, at the video's size.
  ssim=$(ffmpeg -v info -i "$TMP/$file" -i "$TMP/hero-poster.jpg" -filter_complex \
    "[0:v]trim=end_frame=1,format=gbrp[a];[1:v]scale=$width:$height:flags=lanczos,format=gbrp[b];[a][b]ssim" -f null - 2>&1 \
    | grep -o 'All:[0-9.]*' | cut -d: -f2)
  echo "$file: the first frame against the poster, SSIM $ssim"
  node -e "process.exit($ssim >= $POSTER_SSIM_MIN ? 0 : 1)" || { echo "The poster is not $file's first frame."; exit 1; }
  SSIMS+=("\"$file\": $ssim")
done
# Each video's SSIM, for the record at the end.
(IFS=,; echo "{${SSIMS[*]}}") > "$TMP/ssims.json"
DURATION=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$TMP/$(read -r file _ <<< "${VIDEOS[0]}"; echo "$file")")

step "Hand over"
# `public/hero` holds what this run made and nothing else: a video the list no longer names goes.
find "$OUT" -mindepth 1 -maxdepth 1 -delete
for video in "${VIDEOS[@]}"; do
  read -r file _ <<< "$video"
  cp "$TMP/$file" "$OUT/"
done
cp "$TMP/hero-poster.jpg" "$OUT/"
# What was made and measured, for tests/build/hero-clip.test.ts: a file changed by hand no longer has its hash.
node --input-type=module - "$TMP" "$OUT/clip.json" "$DURATION" "$SECONDS_LONG" <<'NODE'
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import process from "node:process";
import { FPS, heroCuts } from "/work/scripts/hero-clip/cuts.mjs";

const [dir, to, duration, seconds] = process.argv.slice(2);
const videos = JSON.parse(readFileSync(`${dir}/videos.json`, "utf8"));
const ssims = JSON.parse(readFileSync(`${dir}/ssims.json`, "utf8"));
const sources = JSON.parse(readFileSync(`${dir}/sources.json`, "utf8"));
const file = (name) => {
  const bytes = readFileSync(`${dir}/${name}`);
  return { bytes: bytes.length, sha256: createHash("sha256").update(bytes).digest("hex") };
};
writeFileSync(to, `${JSON.stringify({
  seconds: Number(Number(duration).toFixed(2)),
  cuts: heroCuts(sources).map(cut => ({ game: cut.game, from: cut.at / FPS, seconds: cut.frames / FPS })),
  sources,
  files: {
    ...Object.fromEntries(videos.map(({ file: name, width, height }) => {
      const made = file(name);
      return [name, { ...made, width, height, kbps: Math.round(made.bytes * 8 / Number(seconds) / 1000) }];
    })),
    "hero-poster.jpg": file("hero-poster.jpg"),
  },
  posterAgainstFirstFrame: ssims,
}, null, 2)}\n`);
NODE
echo "Done: ${#VIDEOS[@]} videos and hero-poster.jpg, $DURATION s."
