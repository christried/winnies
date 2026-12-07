#!/usr/bin/env bash
# Makes the game footage behind the Example run's Overlay inside the hero clip's container (#577, spec #565).
# `make.mjs` starts it with the source clips (the masters in `media/footage/` since #578) at /in (read-only), this
# folder at /script and `app/assets/footage` at /out, and names the games, in their order, as its arguments.
#
# Each source clip becomes a 1280 × 720, 30 fps H.264 MP4 without an audio track, about 1 MB (two passes at the bit
# rate that fills it), and a WebP still of the MP4's first frame. Then it checks them and writes `footage.json`: each
# file's size and hash and each clip's duration, for the Example run's timing and tests/build/footage.test.ts. A check
# that fails stops the script, and nothing is written to /out.
set -euo pipefail

IN=/in
OUT=/out
TMP=/tmp/footage
GAMES=("$@")
[ "${#GAMES[@]}" -gt 0 ] || { echo "Name the games: make.mjs does."; exit 1; }
# About 1 MB a clip: the bit rate aims a little under, for the MP4's own boxes.
TARGET_BYTES=960000
MAX_BYTES=1200000

mkdir -p "$TMP"
for game in "${GAMES[@]}"; do
  [ -f "$IN/$game.mp4" ] || { echo "$game.mp4 is missing from the source folder."; exit 1; }
done

for game in "${GAMES[@]}"; do
  # The video's own length: a source's sound can run longer than its picture.
  seconds=$(ffprobe -v error -select_streams v:0 -show_entries stream=duration -of csv=p=0 "$IN/$game.mp4")
  kbps=$(node -p "Math.floor($TARGET_BYTES * 8 / $seconds / 1000)")
  echo "== $game: $seconds s at $kbps kbit/s"
  # BT.709, as browsers read HD video.
  # No tags of the source (a title can carry a player's name) reach the public repository.
  args=(-i "$IN/$game.mp4" -an -map_metadata -1 -vf "fps=30,scale=1280:720:flags=lanczos:out_color_matrix=bt709:out_range=tv,format=yuv420p"
    -c:v libx264 -preset veryslow -profile:v high -b:v "${kbps}k"
    -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv -passlogfile "$TMP/$game")
  ffmpeg -v error -y "${args[@]}" -pass 1 -f mp4 /dev/null
  ffmpeg -v error -y "${args[@]}" -pass 2 -movflags +faststart "$TMP/$game.mp4"
  ffmpeg -v error -y -i "$TMP/$game.mp4" -frames:v 1 -c:v libwebp -quality 80 "$TMP/$game.webp"

  size=$(stat -c %s "$TMP/$game.mp4")
  [ "$size" -le "$MAX_BYTES" ] || { echo "$game.mp4 is $size bytes, over $MAX_BYTES."; exit 1; }
  [ "$(ffprobe -v error -select_streams v:0 -show_entries stream=codec_name,width,height,r_frame_rate -of csv=p=0 "$TMP/$game.mp4")" = "h264,1280,720,30/1" ] \
    || { echo "$game.mp4 is not 1280 × 720 H.264 at 30 fps."; exit 1; }
  [ -z "$(ffprobe -v error -select_streams a -show_entries stream=index -of csv=p=0 "$TMP/$game.mp4")" ] \
    || { echo "$game.mp4 has an audio track."; exit 1; }
  ffprobe -v error -show_entries format=duration -of csv=p=0 "$TMP/$game.mp4" > "$TMP/$game.seconds"
  echo "$game.mp4: $size bytes, $(cat "$TMP/$game.seconds") s"
done

for game in "${GAMES[@]}"; do
  cp "$TMP/$game.mp4" "$TMP/$game.webp" "$OUT/"
done
# What was made and measured: a file changed by hand no longer has its hash.
node - "$TMP" "$OUT/footage.json" "${GAMES[@]}" <<'NODE'
const { createHash } = require("node:crypto");
const { readFileSync, writeFileSync } = require("node:fs");
const [dir, to, ...games] = process.argv.slice(2);
const file = (name) => {
  const bytes = readFileSync(`${dir}/${name}`);
  return { bytes: bytes.length, sha256: createHash("sha256").update(bytes).digest("hex") };
};
const clips = Object.fromEntries(games.map(game => [game, {
  seconds: Number(Number(readFileSync(`${dir}/${game}.seconds`, "utf8")).toFixed(3)),
  clip: file(`${game}.mp4`),
  still: file(`${game}.webp`),
}]));
writeFileSync(to, `${JSON.stringify({ clips }, null, 2)}\n`);
NODE
echo "Done: seven clips and their stills."
