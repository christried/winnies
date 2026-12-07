// `pnpm footage:masters <folder>`: makes the footage masters again (#578, spec #565) from the maintainer's original
// clips, which are not committed: 1080p60 with sound, about 290 MB, and their sound carries the players' voices. The
// folder holds one original per game of `GAMES` in `make.mjs`, named after the game (`fortnite.mp4` and so on). Commit
// what it writes to `media/footage/`: each game's master and `masters.json`, which records what was made and measured.
//
// A master is the original at 1920 × 1080 and 30 frames a second, the most any file made from it needs, as H.264 at a
// quality that a second encode cannot tell from the original, without its sound and its tags. `pnpm footage` and
// `pnpm clip` make the Example run's footage and the hero clip from the masters, so neither needs the originals.
//
// ffmpeg runs in the hero clip's container (`scripts/hero-clip/Containerfile`), so nothing but Podman is needed on the
// machine (Docker in a cloud session: `CONTAINER_ENGINE=docker pnpm footage:masters <folder>`). The folder is mounted
// read-only.
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { GAMES } from "./games.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, "../..");
const OUT = join(ROOT, "media/footage");
// eslint-disable-next-line node/no-process-env -- a script outside the app: the machine says which engine runs the container
const ENGINE = process.env.CONTAINER_ENGINE || "podman";
const IMAGE = "winnies-hero-clip";

const source = process.argv[2];
if (!source || !existsSync(source)) {
  console.error("Usage: pnpm footage:masters <folder with the seven original clips, each named after its game>");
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
  "/script/masters.sh",
  ...GAMES,
]);
