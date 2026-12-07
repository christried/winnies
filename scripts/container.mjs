// The container that `pnpm clip`, `pnpm footage` and `pnpm footage:masters` run their work in: the pinned Playwright
// image of ADR-0004 plus ffmpeg (`hero-clip/Containerfile`), so nothing but Podman is needed on the machine (Docker in a
// cloud session: `CONTAINER_ENGINE=docker`).
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const CONTEXT = join(dirname(fileURLToPath(import.meta.url)), "hero-clip");
// eslint-disable-next-line node/no-process-env -- a script outside the app: the machine says which engine runs the container
const ENGINE = process.env.CONTAINER_ENGINE || "podman";
/** The image's name, also the stem of the names of the volumes a script keeps. */
export const IMAGE = "winnies-hero-clip";

/**
 * Runs the container engine and stops the script when it fails.
 * @param {string[]} args the engine's arguments
 */
export function engine(args) {
  const run = spawnSync(ENGINE, args, { stdio: "inherit" });
  if (run.error)
    throw new Error(`Could not start ${ENGINE}: ${run.error.message}`);
  if (run.status !== 0)
    process.exit(run.status ?? 1);
}

/** Builds the image, or finds it up to date. */
export function buildImage() {
  engine([
    "build",
    "--tag",
    IMAGE,
    "--file",
    join(CONTEXT, "Containerfile"),
    CONTEXT,
  ]);
}
