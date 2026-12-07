// `pnpm clip`: makes the Landing's hero clip and its poster again (#472, spec #456). Run it when the look of
// the Landing's example run has changed, and commit what it writes: the videos of `app/utils/hero-clip.ts` and
// `hero-poster.jpg` in `public/hero/`, and `scripts/hero-clip/clip.json`, which records what was made and measured.
//
// Since #578 the game footage under the Overlay comes from the committed 1080p footage masters in `media/footage/`
// (`pnpm footage:masters`), not from the 720p footage the Example run plays. Another folder can stand in for them:
// `pnpm clip <folder>`, with the four games of `HERO_GAMES` in `cuts.mjs`, each named after its game (`fortnite.mp4`
// and so on). It is mounted read-only.
//
// Everything runs in the capture's container, the pinned Playwright image of ADR-0004 plus ffmpeg (`Containerfile`),
// so nothing but Podman is needed on the machine (Docker in a cloud session: `CONTAINER_ENGINE=docker pnpm clip`).
// The repository is mounted read-only; the container builds its own copy. Takes about ten minutes.
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, renameSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, "../..");
const OUT = join(ROOT, "public/hero");
// eslint-disable-next-line node/no-process-env -- a script outside the app: the machine says which engine runs the container
const ENGINE = process.env.CONTAINER_ENGINE || "podman";
const IMAGE = "winnies-hero-clip";

const source = process.argv[2] ?? join(ROOT, "media/footage");
if (!existsSync(source)) {
  console.error("Usage: pnpm clip [folder with the four source clips, each named after its game; the masters in media/footage by default]");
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

mkdirSync(OUT, { recursive: true });
engine([
  "build",
  "--tag",
  IMAGE,
  "--file",
  join(HERE, "Containerfile"),
  HERE,
]);
engine([
  "run",
  "--rm",
  "--init",
  "--ipc=host",
  "--volume",
  `${ROOT}:/src:ro`,
  "--volume",
  `${resolve(source)}:/sources:ro`,
  "--volume",
  `${OUT}:/out`,
  // The container's own install and build, kept between runs.
  "--volume",
  `${IMAGE}-work:/work`,
  IMAGE,
  "bash",
  "-c",
  // A copy: bash reads a script as it runs it, and the repository's can change under a run.
  "cp /src/scripts/hero-clip/run.sh /tmp/run.sh && exec bash /tmp/run.sh",
]);
// The record belongs to the script, not to what the site serves.
renameSync(join(OUT, "clip.json"), join(HERE, "clip.json"));
