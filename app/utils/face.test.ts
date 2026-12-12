import { describe, expect, it } from "vitest";
import { FACE_ARTS, faceArtLayers, faceArtOf, faceDiscColours } from "./face";

// The committed files again, read by this test's own glob: the split below must lose nothing of what is committed.
const FILES = import.meta.glob<string>("../assets/faces/*.svg", { query: "?raw", import: "default", eager: true });
const SVG_BODY = /^<svg[^>]*>([\s\S]*)<\/svg>\s*$/;
const bodyOf = (art: string) => FILES[`../assets/faces/${art}.svg`]!.match(SVG_BODY)![1]!;

describe("the shipped files", () => {
  it("are the handoff's 14 face layers, one file per name", () => {
    expect(Object.keys(FILES)).toHaveLength(14);
    expect(FACE_ARTS.map(art => `../assets/faces/${art}.svg`).toSorted()).toEqual(Object.keys(FILES).toSorted());
  });
});

describe("faceArtOf", () => {
  // The glossary's Moods on the left, the handoff's file names (05-assets.md § Faces) on the right.
  it.each([
    ["ready", "ready"],
    ["snooze", "snooze"],
    ["fired-up", "run-0-fired-up"],
    ["locked-in", "run-1-locked-in"],
    ["sweating", "run-2-sweating"],
    ["fumes", "run-3-fumes"],
    ["grumpy", "run-4-grumpy"],
    ["fuming", "run-5-fuming"],
    ["too-easy", "won-too-easy"],
    ["won", "won"],
    ["finally", "won-finally"],
    ["cheer", "cheer"],
    ["party", "party"],
    ["glum", "glum"],
  ] as const)("draws the Mood %s with the layer %s", (mood, art) => {
    expect(faceArtOf(mood)).toBe(art);
  });
});

describe("faceArtLayers", () => {
  it("a face without accents is all features", () => {
    const layers = faceArtLayers("ready");
    expect(layers.accents).toEqual([]);
    expect(layers.features).toBe(bodyOf("ready"));
  });

  it("fumes has two sweat drops on the drip loop, the second one 700 ms ahead (ClayFace's data-ad)", () => {
    const { accents } = faceArtLayers("run-3-fumes");
    expect(accents.map(a => [a.loop, a.delay, a.origin])).toEqual([
      ["drip", 0, "corner"],
      ["drip", -700, "corner"],
    ]);
    expect(accents[0]!.markup).toContain("M86 18Q95 31 86 37Q77 31 86 18Z");
    expect(accents[1]!.markup).toContain("M13 26Q20 36 13 40Q6 36 13 26Z");
  });

  it("fuming’s vein pulses round its own centre and its steam puffs", () => {
    expect(faceArtLayers("run-5-fuming").accents.map(a => [a.loop, a.origin])).toEqual([
      ["vein", "centre"],
      ["steam", "corner"],
    ]);
  });

  it("snooze’s two letters drift together on the zzz loop", () => {
    const { accents } = faceArtLayers("snooze");
    expect(accents.map(a => a.loop)).toEqual(["zzz"]);
    expect(accents[0]!.markup).toContain(">z</text>");
    expect(accents[0]!.markup).toContain(">Z</text>");
  });

  it("the sparkles of Party twinkle round their own centre", () => {
    expect(faceArtLayers("party").accents.map(a => [a.loop, a.origin])).toEqual([
      ["twinkle", "centre"],
    ]);
  });

  it("glum’s one tear wells from its own top on the well loop (04-motion-and-sound.md, Part 14)", () => {
    const { accents } = faceArtLayers("glum");
    expect(accents.map(a => [a.loop, a.delay, a.origin])).toEqual([
      ["well", 0, "top"],
    ]);
    expect(accents[0]!.markup).toContain("class=\"tear\"");
  });

  it.each(FACE_ARTS)("%s loses nothing: its features and accents are its file, in order", (art) => {
    const { features, accents } = faceArtLayers(art);
    expect(features + accents.map(a => a.markup).join("")).toBe(bodyOf(art));
    expect(features).not.toMatch(/class="/);
  });
});

describe("faceDiscColours", () => {
  it.each([
    ["ready", "--color-ready", "--color-ready-lip"],
    ["snooze", "--color-snooze", "--color-snooze-lip"],
    ["fired-up", "--fatigue-0", "--fatigue-lip-0"],
    ["locked-in", "--fatigue-1", "--fatigue-lip-1"],
    ["sweating", "--fatigue-2", "--fatigue-lip-2"],
    ["fumes", "--fatigue-3", "--fatigue-lip-3"],
    ["grumpy", "--fatigue-4", "--fatigue-lip-4"],
    ["fuming", "--fatigue-5", "--fatigue-lip-5"],
    ["too-easy", "--color-won", "--color-won-lip"],
    ["won", "--color-won", "--color-won-lip"],
    ["finally", "--color-won", "--color-won-lip"],
    ["party", "--color-complete", "--color-complete-lip"],
    ["glum", "--color-glum", "--color-glum-lip"],
  ] as const)("a %s disc is %s with the lip %s", (mood, disc, lip) => {
    expect(faceDiscColours(mood)).toEqual({ disc: `var(${disc})`, lip: `var(${lip})` });
  });
});
