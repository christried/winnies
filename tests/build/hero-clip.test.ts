import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import footage from "../../app/assets/footage/footage.json";
import record from "../../scripts/hero-clip/clip.json";

// The Landing's hero clip (#472, spec #456; over real footage since #578, spec #565): `pnpm clip` makes `hero.mp4`, `hero.webm` and `hero-poster.jpg` in
// `public/hero` and checks them where ffmpeg is at hand, in its container: the two videos together under 6 MB, and the
// poster equal to each video's first frame. It lays the Overlay over a cut of four game clips; what it made and measured is in `scripts/hero-clip/clip.json`. This test
// holds the committed files to that record, so a file swapped or edited by hand fails here, and it holds the build to
// the same files. No picture is compared (ADR-0006). Run `pnpm build` first, then `pnpm test:build`.
const ROOT = resolve(import.meta.dirname, "../..");
const FILES = ["hero.mp4", "hero.webm", "hero-poster.jpg"] as const;
const VIDEOS = ["hero.mp4", "hero.webm"] as const;
/** Together under 6 MB (spec #456). */
const SUM_MAX = 6_000_000;
/** The games the clip cuts between, in their order (spec #565). */
const GAMES = [
  "fortnite",
  "fall-guys",
  "falling-platforms",
  "league-of-legends",
];
/** How alike `run.sh` asks the poster and a video's first frame to be; 1 is identical. */
const POSTER_SSIM_MIN = 0.95;

const sha256 = (path: string) => createHash("sha256").update(readFileSync(path)).digest("hex");

describe("the hero clip", () => {
  it.each(FILES)("public/hero/%s is the file `pnpm clip` made and measured", (name) => {
    const path = join(ROOT, "public/hero", name);

    expect(readFileSync(path).length).toBe(record.files[name].bytes);
    expect(sha256(path), `${name} differs from scripts/hero-clip/clip.json: make the clip again with \`pnpm clip\`.`).toBe(record.files[name].sha256);
  });

  it("has two videos that are together under 6 MB", () => {
    const sum = VIDEOS.reduce((bytes, name) => bytes + readFileSync(join(ROOT, "public/hero", name)).length, 0);

    expect(sum).toBeLessThan(SUM_MAX);
  });

  it("cuts hard between Fortnite, Fall Guys, Falling Platforms and League of Legends, about 5.5 s each, 22 s in all", () => {
    const cuts = record.cuts;

    expect(cuts.map(cut => cut.game)).toEqual(GAMES);
    for (const [i, cut] of cuts.entries()) {
      expect(cut.seconds).toBeCloseTo(5.5, 1);
      expect(cut.from).toBeCloseTo(i * 5.5, 1);
    }
    expect(record.seconds).toBeCloseTo(22, 0);
  });

  it.each(GAMES)("shows no more of %s than its committed clip holds", (game) => {
    const cut = record.cuts.find(cut => cut.game === game)!;

    expect(cut.seconds).toBeLessThanOrEqual(footage.clips[game as keyof typeof footage.clips].seconds);
  });

  it.each(VIDEOS)("has a poster that was measured equal to the first frame of %s", (name) => {
    expect(record.posterAgainstFirstFrame[name]).toBeGreaterThanOrEqual(POSTER_SSIM_MIN);
  });

  it.each(FILES)("the build serves %s unchanged", (name) => {
    const built = join(ROOT, ".output/public/hero", name);

    // A missing build must fail loudly, never pass on nothing.
    expect(existsSync(built), "Run `pnpm build` first.").toBe(true);
    expect(sha256(built)).toBe(record.files[name].sha256);
  });
});
