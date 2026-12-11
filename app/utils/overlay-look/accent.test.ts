import { describe, expect, it } from "vitest";
import { accentFill, contrastRatio, OVERLAY_INK, overlayPlayerFill } from "./accent";

// The Overlay's own accent and its Player fills (#692, spec #477 story 46; `02-tokens.md` "Own accent" and "Player fills
// on the Overlay"): text on the Overlay reads at 7:1 or more. The accent is drawn as picked on the running ring; the
// progress pill's fill is the accent deepened until its ink reaches 7:1. The expected colours are the hand-off's.

describe("the contrast of two colours", () => {
  it("is 21 for black on white, either way round", () => {
    expect(contrastRatio("#000000", "#FFFFFF")).toBeCloseTo(21, 5);
    expect(contrastRatio("#FFFFFF", "#000000")).toBeCloseTo(21, 5);
  });

  it("is 1 for a colour on itself, in any case of its digits", () => {
    expect(contrastRatio("#ff6fae", "#FF6FAE")).toBe(1);
  });
});

describe("the progress pill on an own accent", () => {
  it("keeps an accent its ink already reads on at 7:1, with the cocoa ink", () => {
    const fill = accentFill("#00D1E0");

    expect(fill).toEqual({ fill: "#00D1E0", ink: OVERLAY_INK.cocoa });
    expect(contrastRatio(fill.fill, fill.ink)).toBeCloseTo(10, 0);
  });

  // The hand-off names #6B32CC, a step further than its own rule goes: #6C32CE already reads at 7.03:1
  // (docs/design-deviations.md, #692).
  it("deepens a violet with black until the white ink reads at 7:1", () => {
    const fill = accentFill("#7C3AED");

    expect(fill).toEqual({ fill: "#6C32CE", ink: OVERLAY_INK.white });
    expect(contrastRatio(fill.fill, fill.ink)).toBeGreaterThanOrEqual(7);
  });

  it("deepens a cherry the same way", () => {
    expect(accentFill("#E0245E")).toEqual({ fill: "#AA1B47", ink: OVERLAY_INK.white });
  });

  it("lightens a mid colour with white where the cocoa ink reads better", () => {
    const fill = accentFill("#2F86C6");

    expect(fill).toEqual({ fill: "#65A5D5", ink: OVERLAY_INK.cocoa });
    expect(contrastRatio(fill.fill, fill.ink)).toBeGreaterThanOrEqual(7);
  });

  it("deepens no further than the first step that reaches 7:1", () => {
    // The settings' swatches that need it, today's running ring and a grey halfway between the two inks.
    for (const accent of [
      "#7C3AED",
      "#2F86C6",
      "#E0245E",
      "#D9478A",
      "#808080",
    ]) {
      const { fill, ink } = accentFill(accent);

      expect(contrastRatio(fill, ink), accent).toBeGreaterThanOrEqual(7);
      expect(contrastRatio(fill, ink), accent).toBeLessThan(7.2);
    }
  });

  it("answers in capitals, whatever the case of the accent", () => {
    expect(accentFill("#7c3aed").fill).toBe("#6C32CE");
  });
});

describe("a Player's fill on the Overlay", () => {
  // The hand-off's table: each of the twelve Player colours, deepened with black until the white initials read at 7:1.
  const TABLE = [
    ["#4568EA", "#3550B4"],
    ["#BD5401", "#924101"],
    ["#026C2F", "#02672D"],
    ["#8037BD", "#7A34B4"],
    ["#B81924", "#AF1822"],
    ["#09817C", "#07635F"],
    ["#926E07", "#705505"],
    ["#904079", "#893D73"],
    ["#09749C", "#076081"],
    ["#646706", "#595C05"],
    ["#7E4312", "#7E4312"],
    ["#4B516F", "#4B516F"],
  ] as const;

  it.each(TABLE)("deepens %s to %s", (app, overlay) => {
    expect(overlayPlayerFill(app)).toBe(overlay);
    expect(contrastRatio(overlay, OVERLAY_INK.white)).toBeGreaterThanOrEqual(7);
  });
});
