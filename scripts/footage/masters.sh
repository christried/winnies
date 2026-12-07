#!/usr/bin/env bash
# Makes the footage masters inside the hero clip's container (#578, spec #565). `masters.mjs` starts it with the
# maintainer's original clips at /in (read-only), this folder at /script and `media/footage` at /out, and names the
# games, in their order, as its arguments.
#
# Each original, whole, becomes a 1920 × 1080, 30 fps H.264 MP4 without its sound and its tags: the sound carries the
# players' voices, and a title can carry a player's name, and neither is ever published. `CRF` is the quality: the
# point where a master still cannot be told from its original after the second encode, measured on these seven clips,
# while the seven stay around 50 MB. Then it checks them and writes `masters.json`: each file's size and hash and each
# clip's duration, for tests/build/footage-masters.test.ts. A check that fails stops the script, and nothing is written
# to /out.
set -euo pipefail

IN=/in
OUT=/out
TMP=/tmp/masters
GAMES=("$@")
[ "${#GAMES[@]}" -gt 0 ] || { echo "Name the games: masters.mjs does."; exit 1; }
CRF=22
# Around 50 MB for the seven.
ALL_MAX=60000000

mkdir -p "$TMP"
for game in "${GAMES[@]}"; do
  [ -f "$IN/$game.mp4" ] || { echo "$game.mp4 is missing from the folder of originals."; exit 1; }
done

for game in "${GAMES[@]}"; do
  (
    # The originals are tagged with their own colours: scale reads them, and writes BT.709, as browsers read HD video.
    ffmpeg -v error -y -i "$IN/$game.mp4" -an -map_metadata -1 \
      -vf "fps=30,scale=1920:1080:flags=lanczos:out_color_matrix=bt709:out_range=tv,format=yuv420p" \
      -c:v libx264 -preset slow -crf "$CRF" -profile:v high \
      -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv -movflags +faststart "$TMP/$game.mp4"
    [ "$(ffprobe -v error -select_streams v:0 -show_entries stream=codec_name,width,height,r_frame_rate -of csv=p=0 "$TMP/$game.mp4")" = "h264,1920,1080,30/1" ] \
      || { echo "$game.mp4 is not 1920 × 1080 H.264 at 30 fps."; exit 1; }
    [ -z "$(ffprobe -v error -select_streams a -show_entries stream=index -of csv=p=0 "$TMP/$game.mp4")" ] \
      || { echo "$game.mp4 has an audio track."; exit 1; }
    ffprobe -v error -show_entries format=duration -of csv=p=0 "$TMP/$game.mp4" > "$TMP/$game.seconds"
    echo "$game.mp4: $(stat -c %s "$TMP/$game.mp4") bytes, $(cat "$TMP/$game.seconds") s"
  ) &
done
wait
for game in "${GAMES[@]}"; do
  [ -f "$TMP/$game.seconds" ] || { echo "$game.mp4 was not made."; exit 1; }
done
ALL=$(du -cb "$TMP"/*.mp4 | tail -1 | cut -f1)
echo "The seven together: $ALL bytes"
[ "$ALL" -lt "$ALL_MAX" ] || { echo "The masters are over $ALL_MAX bytes together."; exit 1; }

for game in "${GAMES[@]}"; do
  cp "$TMP/$game.mp4" "$OUT/"
done
# What was made and measured: a file changed by hand no longer has its hash.
node - "$TMP" "$OUT/masters.json" "${GAMES[@]}" <<'NODE'
const { createHash } = require("node:crypto");
const { readFileSync, writeFileSync } = require("node:fs");
const [dir, to, ...games] = process.argv.slice(2);
const clips = Object.fromEntries(games.map((game) => {
  const bytes = readFileSync(`${dir}/${game}.mp4`);
  return [game, {
    seconds: Number(Number(readFileSync(`${dir}/${game}.seconds`, "utf8")).toFixed(3)),
    bytes: bytes.length,
    sha256: createHash("sha256").update(bytes).digest("hex"),
  }];
}));
writeFileSync(to, `${JSON.stringify({ clips }, null, 2)}\n`);
NODE
echo "Done: seven masters."
