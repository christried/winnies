// The hero clip's cuts (#578, spec #565): the Overlay, captured over a transparent background, is laid over a cut of
// four of the committed game clips (`app/assets/footage/`), each shown from its start for the same 5.5 s and then cut
// hard to the next. Pure, so `cuts.test.ts` drives it: `capture.mjs` films as many frames as the cuts hold, and
// `run.sh` asks this file for ffmpeg's picture (`node cuts.mjs <footage.json> <frames pattern>`).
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
/** The clip's rate, the capture's and the footage's. */
export const FPS = 30;
/** The clip's size. */
const WIDTH = 1920;
const HEIGHT = 1080;

/**
 * The clip's cuts: each game from its clip's start, for `SHOT_SECONDS`, one after the other.
 * @param {Record<string, number>} footage each game's clip length in seconds, as `footage.json` records it
 * @returns {{ game: string, at: number, frames: number }[]} each cut's game, the clip's frame it starts at, and how
 *   many frames it lasts
 */
export function heroCuts(footage) {
  const frames = Math.round(SHOT_SECONDS * FPS);
  return HERO_GAMES.map((game, i) => {
    const seconds = footage[game];
    if (seconds === undefined)
      throw new Error(`The footage has no clip of ${game}.`);
    if (Math.floor(seconds * FPS) < frames)
      throw new Error(`The clip of ${game} lasts ${seconds} s, shorter than its ${SHOT_SECONDS} s in the hero clip.`);
    return { game, at: i * frames, frames };
  });
}

/**
 * The ffmpeg inputs and picture that lay the captured frames (input 0) over the cuts (inputs 1 to 4), as one 1920 ×
 * 1080 BT.709 video, labelled `[v]`. The footage is scaled up from 720p and mixed in RGB, so the Overlay keeps its
 * colours.
 * @param {{ game: string, frames: number }[]} cuts the cuts
 * @param {string} folder where the footage is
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
    + `scale=${WIDTH}:${HEIGHT}:flags=lanczos:in_color_matrix=bt709:in_range=tv,format=gbrp,setsar=1[s${i}]`);
  const labels = cuts.map((_, i) => `[s${i}]`).join("");
  const graph = [
    ...shots,
    `${labels}concat=n=${cuts.length}:v=1:a=0[bg]`,
    `[0:v]format=gbrap[fg]`,
    `[bg][fg]overlay=format=gbrp:shortest=1,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p[v]`,
  ].join(";");
  return { inputs, graph };
}

/**
 * The cuts of the committed footage.
 * @param {string} record the path of `footage.json`
 */
export function committedCuts(record) {
  const { clips } = JSON.parse(readFileSync(record, "utf8"));
  return heroCuts(Object.fromEntries(Object.entries(clips).map(([game, clip]) => [game, clip.seconds])));
}

// From `run.sh`: prints ffmpeg's inputs, one a line, then the picture on the last line.
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [record, frames] = process.argv.slice(2);
  const folder = record.slice(0, record.lastIndexOf("/"));
  const { inputs, graph } = heroGraph(committedCuts(record), folder, frames);
  process.stdout.write(`${[...inputs, graph].join("\n")}\n`);
}
