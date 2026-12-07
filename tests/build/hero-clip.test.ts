import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { HERO_POSTER, HERO_VIDEOS } from "../../app/utils/hero-clip";
import masters from "../../media/footage/masters.json";
import record from "../../scripts/hero-clip/clip.json";
import { trackKinds } from "../support/media";

// The Landing's hero clip (#472, spec #456; over real footage since #578, spec #565): `pnpm clip` makes its videos and
// its poster in `public/hero` and checks them where ffmpeg is at hand, in its container: each video under its budget,
// at its size, silent, and the poster equal to each video's first frame. It lays the Overlay over a cut of four game
// clips, the footage masters of `media/footage/masters.json`; what it made and measured is in
// `scripts/hero-clip/clip.json`. The Landing's video frame lists the videos in `app/utils/hero-clip.ts`, each with its
// size and its budget: a large screen gets a 1080p VP9 WebM or a 720p H.264 MP4, a phone lighter ones, and a browser
// downloads one file of the four. This test holds the committed files to the record and to that list, reads from each
// video itself that it holds a picture and no sound, ties the record's source clips to the masters, and holds the build
// to the same files. No picture is compared (ADR-0006). Run `pnpm build` first, then `pnpm test:build`.
const ROOT = resolve(import.meta.dirname, "../..");
const HERO = join(ROOT, "public/hero");
const fileName = (src: string) => src.slice(src.lastIndexOf("/") + 1);
const VIDEOS = HERO_VIDEOS.map(video => fileName(video.src));
const FILES = [
  ...VIDEOS,
  fileName(HERO_POSTER),
];
/** The games the clip cuts between, in their order (spec #565). */
const GAMES = [
  "fortnite",
  "fall-guys",
  "falling-platforms",
  "league-of-legends",
];
/** How alike `run.sh` asks the poster and a video's first frame to be; 1 is identical. */
const POSTER_SSIM_MIN = 0.93;

interface RecordedFile { bytes: number; sha256: string; width?: number; height?: number }
const files = record.files as Record<string, RecordedFile>;
const sha256 = (path: string) => createHash("sha256").update(readFileSync(path)).digest("hex");

describe("the hero clip", () => {
  it("has in public/hero exactly the files its record holds, which are the videos the Landing lists and the poster", () => {
    expect(readdirSync(HERO).sort()).toEqual(Object.keys(files).sort());
    expect(Object.keys(files).sort()).toEqual([...FILES].sort());
  });

  it.each(FILES)("public/hero/%s is the file `pnpm clip` made and measured", (file) => {
    const path = join(HERO, file);

    expect(readFileSync(path).length).toBe(files[file]!.bytes);
    expect(sha256(path), `${file} differs from scripts/hero-clip/clip.json: make the clip again with \`pnpm clip\`.`).toBe(files[file]!.sha256);
  });

  it.each(VIDEOS)("public/hero/%s holds a picture and no sound", (file) => {
    expect(trackKinds(readFileSync(join(HERO, file)))).toEqual(["video"]);
  });

  it.each(HERO_VIDEOS.map(video => [
    fileName(video.src),
    video,
  ] as const))("%s was made at the size the Landing lists it at", (file, video) => {
    expect([files[file]!.width, files[file]!.height]).toEqual([video.width, video.height]);
  });

  it("gives a large screen a 1080p VP9 WebM, or a 720p H.264 MP4 without VP9, each under 4.5 MB", () => {
    const large = HERO_VIDEOS.filter(video => video.media === "(min-width: 640px)");

    expect(large.map(video => [
      video.type,
      video.width,
      video.height,
      video.maxBytes,
    ])).toEqual([
      ["video/webm", 1920, 1080, 4_500_000],
      ["video/mp4", 1280, 720, 4_500_000],
    ]);
    for (const video of large)
      expect(files[fileName(video.src)]!.bytes).toBeLessThan(video.maxBytes);
  });

  it("gives a phone a lighter 720p VP9 WebM, or a 540p H.264 MP4 without VP9, each under 2.5 MB", () => {
    const phone = HERO_VIDEOS.filter(video => video.media === undefined);

    expect(phone.map(video => [
      video.type,
      video.width,
      video.height,
      video.maxBytes,
    ])).toEqual([
      ["video/webm", 1280, 720, 2_500_000],
      ["video/mp4", 960, 540, 2_500_000],
    ]);
    for (const video of phone)
      expect(files[fileName(video.src)]!.bytes).toBeLessThan(video.maxBytes);
  });

  it("lists the large screen's videos first, so a browser that reads no media query still finds a video it can play", () => {
    const media = HERO_VIDEOS.map(video => video.media);
    const firstPhone = media.indexOf(undefined);

    expect(firstPhone).toBeGreaterThan(0);
    expect(media.slice(firstPhone).every(query => query === undefined)).toBe(true);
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

  it.each(GAMES)("shows no more of %s than its source clip holds", (game) => {
    const cut = record.cuts.find(cut => cut.game === game)!;

    expect(cut.seconds).toBeLessThanOrEqual(record.sources[game as keyof typeof record.sources]);
  });

  it.each(GAMES)("cuts %s from its footage master, the one media/footage/masters.json records", (game) => {
    const master = (masters.clips as Record<string, { seconds: number }>)[game];

    expect(master, `media/footage/masters.json records no master of ${game}.`).toBeDefined();
    expect(
      record.sources[game as keyof typeof record.sources],
      `The clip cut ${game} from another clip than its master: make the clip again with \`pnpm clip\`.`,
    ).toBeCloseTo(master!.seconds, 3);
  });

  it.each(VIDEOS)("has a poster that was measured equal to the first frame of %s", (file) => {
    expect((record.posterAgainstFirstFrame as Record<string, number>)[file]).toBeGreaterThanOrEqual(POSTER_SSIM_MIN);
  });

  it.each(FILES)("the build serves %s unchanged", (file) => {
    const built = join(ROOT, ".output/public/hero", file);

    // A missing build must fail loudly, never pass on nothing.
    expect(existsSync(built), "Run `pnpm build` first.").toBe(true);
    expect(sha256(built)).toBe(files[file]!.sha256);
  });
});
