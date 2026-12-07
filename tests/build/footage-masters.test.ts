import type { Buffer } from "node:buffer";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import record from "../../media/footage/masters.json";
import { mp4Tags, trackKinds } from "../support/media";

// The footage masters (#578, spec #565): `pnpm footage:masters` makes one 1080p, 30 fps H.264 MP4 a game from the
// maintainer's original clips, without their sound and their tags, and records each in `media/footage/masters.json`.
// They are committed, outside `app/` and `public/` so nothing serves or bundles them, and `pnpm footage` and
// `pnpm clip` make the Example run's footage and the hero clip from them. This test holds the committed masters to their
// record and reads from each file itself that it is a 1920 × 1080 picture at 30 frames a second without sound and without
// tags but its encoder's name. No picture is compared (ADR-0006).
const FOLDER = resolve(import.meta.dirname, "../../media/footage");
const GAMES = [
  "league-of-legends",
  "elden-ring",
  "fortnite",
  "world-of-warcraft",
  "counter-strike-2",
  "falling-platforms",
  "fall-guys",
] as const;
/** The seven together stay around 50 MB (#578): the repository carries them in every clone. */
const ALL_MAX = 60_000_000;

type Game = typeof GAMES[number];
const masters = record.clips as Record<Game, { seconds: number; bytes: number; sha256: string }>;
const sha256 = (bytes: Buffer) => createHash("sha256").update(bytes).digest("hex");

/**
 * The body of an MP4's first box of a kind, found by its name.
 * @param bytes the MP4
 * @param kind the box's four letters
 * @returns where its body starts
 */
function box(bytes: Buffer, kind: string) {
  const at = bytes.indexOf(kind);
  expect(at, `the MP4 has no ${kind} box`).toBeGreaterThan(0);
  return at + 4;
}

/**
 * An MP4's picture size, from its track header: the box's last 8 bytes, two 16.16 fixed-point numbers.
 * @param bytes the MP4 with one track
 * @returns its width and height in pixels
 */
function pictureSize(bytes: Buffer) {
  const body = box(bytes, "tkhd");
  const end = body - 8 + bytes.readUInt32BE(body - 8);
  return [bytes.readUInt32BE(end - 8) / 65536, bytes.readUInt32BE(end - 4) / 65536];
}

/**
 * An MP4's frame rate: its media's time scale over the duration of its first frames.
 * @param bytes the MP4 with one track
 * @returns frames a second
 */
function frameRate(bytes: Buffer) {
  const mdhd = box(bytes, "mdhd");
  const scale = bytes[mdhd] === 1
    ? bytes.readUInt32BE(mdhd + 20)
    : bytes.readUInt32BE(mdhd + 12);
  const stts = box(bytes, "stts");
  return scale / bytes.readUInt32BE(stts + 12);
}

/**
 * How long an MP4 lasts, in seconds, from its movie header.
 * @param bytes the MP4
 * @returns its duration
 */
function seconds(bytes: Buffer) {
  const at = box(bytes, "mvhd");
  return bytes[at] === 1
    ? Number(bytes.readBigUInt64BE(at + 24)) / bytes.readUInt32BE(at + 20)
    : bytes.readUInt32BE(at + 16) / bytes.readUInt32BE(at + 12);
}

describe("the footage masters", () => {
  it("are one MP4 for each of the seven games, beside their record and their note, and nothing else", () => {
    expect(Object.keys(masters).sort()).toEqual([...GAMES].sort());
    expect(readdirSync(FOLDER).sort()).toEqual([
      ...GAMES.map(game => `${game}.mp4`),
      "LICENSE.md",
      "masters.json",
    ].sort());
  });

  it.each(GAMES)("media/footage/%s.mp4 is the file `pnpm footage:masters` made and measured", (game) => {
    const bytes = readFileSync(join(FOLDER, `${game}.mp4`));

    expect(bytes.length).toBe(masters[game].bytes);
    expect(sha256(bytes), `${game}.mp4 differs from media/footage/masters.json: make the masters again.`).toBe(masters[game].sha256);
  });

  it.each(GAMES)("%s.mp4 is a 1920 × 1080 picture at 30 frames a second, without sound, as long as its record says", (game) => {
    const bytes = readFileSync(join(FOLDER, `${game}.mp4`));

    expect(trackKinds(bytes)).toEqual(["video"]);
    expect(pictureSize(bytes)).toEqual([1920, 1080]);
    expect(frameRate(bytes)).toBe(30);
    expect(seconds(bytes)).toBeCloseTo(masters[game].seconds, 1);
  });

  it.each(GAMES)("%s.mp4 carries no title, comment, artist or other tag of its original, only its encoder's name", (game) => {
    // `©too` is the encoder, ffmpeg's own name for itself; a title can carry a player's name.
    expect(mp4Tags(readFileSync(join(FOLDER, `${game}.mp4`)))).toEqual(["©too"]);
  });

  it("stay around 50 MB together", () => {
    const sum = GAMES.reduce((bytes, game) => bytes + masters[game].bytes, 0);

    expect(sum).toBeLessThan(ALL_MAX);
  });
});
