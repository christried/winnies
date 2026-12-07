// The hero clip's cuts (#578, spec #565): the Overlay, captured over a transparent background, is laid over a cut of
// four game clips, each shown from its start for the same 5.5 s and then cut hard to the next. The clips are the 1080p30
// footage masters in `media/footage/` by default, the ones `pnpm footage` makes the Example run's footage from, not that
// committed 720p footage: scaled up and encoded a second time, it looked blocky. Pure, so `cuts.test.ts` drives it:
// `capture.mjs` films `HERO_FRAMES` frames, and `run.sh` asks this file for ffmpeg's picture
// (`node cuts.mjs <folder of source clips> <their lengths as JSON> <frames pattern>`).
import { readFileSync } from "node:fs";
import process from "node:process";
import { fileURLToPath } from "node:url";

/** The games the clip cuts between, in their order. */
export const HERO_GAMES = [
  "fortnite",
  "fall-guys",
  "falling-platforms",
  "league-of-legends",
];
/** How long each game shows. */
export const SHOT_SECONDS = 5.5;
/** The clip's rate, the capture's. */
export const FPS = 30;
/** How many frames each game shows. */
const SHOT_FRAMES = Math.round(SHOT_SECONDS * FPS);
/** How many frames the clip lasts, and the capture films. */
export const HERO_FRAMES = HERO_GAMES.length * SHOT_FRAMES;
/** The picture's size: the large screen's video, which the others are scaled down from. */
const WIDTH = 1920;
const HEIGHT = 1080;

/**
 * The clip's cuts: each game from its clip's start, for `SHOT_SECONDS`, one after the other.
 * @param {Record<string, number>} sources each game's source clip length in seconds
 * @returns {{ game: string, at: number, frames: number }[]} each cut's game, the clip's frame it starts at, and how
 *   many frames it lasts
 */
export function heroCuts(sources) {
  return HERO_GAMES.map((game, i) => {
    const seconds = sources[game];
    if (seconds === undefined)
      throw new Error(`The source clips have none of ${game}.`);
    if (Math.floor(seconds * FPS) < SHOT_FRAMES)
      throw new Error(`The clip of ${game} lasts ${seconds} s, shorter than its ${SHOT_SECONDS} s in the hero clip.`);
    return { game, at: i * SHOT_FRAMES, frames: SHOT_FRAMES };
  });
}

/**
 * The ffmpeg inputs and picture that lay the captured frames (input 0) over the cuts (inputs 1 to 4), as one 1920 ×
 * 1080 BT.709 video at 30 frames a second, labelled `[v]`. Each source clip is read in the colours it is tagged with
 * and mixed in RGB, so the Overlay keeps its colours.
 * @param {{ game: string, frames: number }[]} cuts the cuts
 * @param {string} folder where the source clips are, each named after its game
 * @param {string} frames the captured frames, as ffmpeg's pattern
 * @returns {{ inputs: string[], graph: string }} ffmpeg's input arguments and its `-filter_complex`
 */
export function heroGraph(cuts, folder, frames) {
  const inputs = [
    "-framerate",
    String(FPS),
    "-i",
    frames,
    ...cuts.flatMap(cut => ["-i", `${folder}/${cut.game}.mp4`]),
  ];
  const shots = cuts.map((cut, i) => `[${i + 1}:v]fps=${FPS},trim=end_frame=${cut.frames},setpts=PTS-STARTPTS,`
    + `scale=${WIDTH}:${HEIGHT}:flags=lanczos,format=gbrp,setsar=1[s${i}]`);
  const labels = cuts.map((_, i) => `[s${i}]`).join("");
  const graph = [
    ...shots,
    `${labels}concat=n=${cuts.length}:v=1:a=0[bg]`,
    `[0:v]format=gbrap[fg]`,
    `[bg][fg]overlay=format=gbrp:shortest=1,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p[v]`,
  ].join(";");
  return { inputs, graph };
}

// From `run.sh`: prints ffmpeg's inputs, one a line, then the picture on the last line.
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [folder, lengths, frames] = process.argv.slice(2);
  const { inputs, graph } = heroGraph(heroCuts(JSON.parse(readFileSync(lengths, "utf8"))), folder, frames);
  process.stdout.write(`${[...inputs, graph].join("\n")}\n`);
}
