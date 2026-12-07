import type { Buffer } from "node:buffer";
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import record from "../../app/assets/footage/footage.json";

// The game footage behind the Example run's Overlay (#577, spec #565): `pnpm footage` makes each game's 720p clip and
// the still of its first frame in `app/assets/footage` from the maintainer's source clips, checks them where ffmpeg is
// at hand, in its container, and records what it made in `footage.json`. This test holds the committed files to that
// record, so a file swapped or edited by hand fails here, reads from each clip itself that it has no sound and lasts
// what the record says, and holds the build to the same files. No picture is compared (ADR-0006). Run `pnpm build`
// first, then `pnpm test:build`.
const ROOT = resolve(import.meta.dirname, "../..");
const FOLDER = join(ROOT, "app/assets/footage");
const GAMES = [
  "league-of-legends",
  "elden-ring",
  "fortnite",
  "world-of-warcraft",
  "counter-strike-2",
  "falling-platforms",
  "fall-guys",
] as const;
/** About 1 MB a clip (spec #565). */
const CLIP_MAX = 1_200_000;

type Game = typeof GAMES[number];
const clips = record.clips as Record<Game, { seconds: number; clip: { bytes: number; sha256: string }; still: { bytes: number; sha256: string } }>;
const FILES = GAMES.flatMap(game => [
  [`${game}.mp4`, clips[game].clip],
  [`${game}.webp`, clips[game].still],
] as const);

const sha256 = (bytes: Buffer) => createHash("sha256").update(bytes).digest("hex");

/**
 * The kinds of track an MP4 holds, read from its handler boxes: `vide` for a picture, `soun` for sound.
 * @param bytes the MP4
 * @returns the handler type of each track
 */
function trackKinds(bytes: Buffer) {
  const kinds: string[] = [];
  for (let at = bytes.indexOf("hdlr"); at !== -1; at = bytes.indexOf("hdlr", at + 4))
    kinds.push(bytes.toString("latin1", at + 12, at + 16));
  return kinds.filter(kind => kind === "vide" || kind === "soun");
}

/**
 * How long an MP4 lasts, in seconds, from its movie header.
 * @param bytes the MP4
 * @returns its duration
 */
function mp4Seconds(bytes: Buffer) {
  const at = bytes.indexOf("mvhd") + 4;
  const version = bytes[at]!;
  return version === 1
    ? Number(bytes.readBigUInt64BE(at + 24)) / bytes.readUInt32BE(at + 20)
    : bytes.readUInt32BE(at + 16) / bytes.readUInt32BE(at + 12);
}

describe("the game footage", () => {
  it("has a clip and a still for each of the seven games, and nothing else in its record", () => {
    expect(Object.keys(record.clips).sort()).toEqual([...GAMES].sort());
  });

  it.each(FILES)("app/assets/footage/%s is the file `pnpm footage` made and measured", (name, made) => {
    const bytes = readFileSync(join(FOLDER, name));

    expect(bytes.length).toBe(made.bytes);
    expect(sha256(bytes), `${name} differs from app/assets/footage/footage.json: make the footage again with \`pnpm footage\`.`).toBe(made.sha256);
  });

  it.each(GAMES)("%s.mp4 is about 1 MB, a picture without sound, as long as its record says", (game) => {
    const bytes = readFileSync(join(FOLDER, `${game}.mp4`));

    expect(bytes.length).toBeLessThan(CLIP_MAX);
    expect(trackKinds(bytes)).toEqual(["vide"]);
    expect(mp4Seconds(bytes)).toBeCloseTo(clips[game].seconds, 1);
  });

  it.each(FILES)("the build serves %s unchanged", (name, made) => {
    const assets = join(ROOT, ".output/public/_nuxt");

    // A missing build must fail loudly, never pass on nothing.
    expect(existsSync(assets), "Run `pnpm build` first.").toBe(true);
    const ext = name.slice(name.lastIndexOf("."));
    const built = readdirSync(assets).filter(file => file.endsWith(ext)).map(file => sha256(readFileSync(join(assets, file))));
    expect(built).toContain(made.sha256);
  });
});
