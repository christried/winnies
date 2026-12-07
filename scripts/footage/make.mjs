// `pnpm footage <folder>`: makes the game footage behind the Example run's Overlay again (#577, spec #565) from the
// maintainer's source clips, which are not committed. The folder holds one clip per game of `GAMES`, named after the
// game: `league-of-legends.mp4`, `fortnite.mp4` and so on. Commit what it writes to `app/assets/footage/`: each game's
// 720p clip, the still of its first frame, and `footage.json`, which records what was made and measured.
//
// ffmpeg runs in the hero clip's container (`scripts/hero-clip/Containerfile`), so nothing but Podman is needed on the
// machine (Docker in a cloud session: `CONTAINER_ENGINE=docker pnpm footage <folder>`). The folder is mounted read-only.
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, "../..");
const OUT = join(ROOT, "app/assets/footage");
// eslint-disable-next-line node/no-process-env -- a script outside the app: the machine says which engine runs the container
const ENGINE = process.env.CONTAINER_ENGINE || "podman";
const IMAGE = "winnies-hero-clip";
/** The seven games, in the order `footage.json` records them: `run.sh` takes them from here. */
const GAMES = [
  "league-of-legends",
  "elden-ring",
  "fortnite",
  "world-of-warcraft",
  "counter-strike-2",
  "falling-platforms",
  "fall-guys",
];

const source = process.argv[2];
if (!source || !existsSync(source)) {
  console.error("Usage: pnpm footage <folder with the seven source clips, each named after its game>");
  process.exit(1);
}

/**
 * Runs the container engine and stops this script when it fails.
 * @param {string[]} args the engine's arguments
 */
function engine(args) {
  const run = spawnSync(ENGINE, args, { stdio: "inherit" });
  if (run.error)
    throw new Error(`Could not start ${ENGINE}: ${run.error.message}`);
  if (run.status !== 0)
    process.exit(run.status ?? 1);
}

engine([
  "build",
  "--tag",
  IMAGE,
  "--file",
  join(ROOT, "scripts/hero-clip/Containerfile"),
  join(ROOT, "scripts/hero-clip"),
]);
engine([
  "run",
  "--rm",
  "--volume",
  `${resolve(source)}:/in:ro`,
  "--volume",
  `${HERE}:/script:ro`,
  "--volume",
  `${OUT}:/out`,
  IMAGE,
  "bash",
  "/script/run.sh",
  ...GAMES,
]);
