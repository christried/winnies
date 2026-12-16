import { describe, expect, it } from "vitest";
import { contrastRatio, OVERLAY_INK, overlayPlayerFill } from "./contrast";

// Contrast on the Overlay and its Player fills (#692, spec #477; `02-tokens.md` "Player fills on the Overlay"): text on
// the Overlay reads at 7:1 or more. The expected colours are the hand-off's.

describe("the contrast of two colours", () => {
  it("is 21 for black on white, either way round", () => {
    expect(contrastRatio("#000000", "#FFFFFF")).toBeCloseTo(21, 5);
    expect(contrastRatio("#FFFFFF", "#000000")).toBeCloseTo(21, 5);
  });

  it("is 1 for a colour on itself, in any case of its digits", () => {
    expect(contrastRatio("#ff6fae", "#FF6FAE")).toBe(1);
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
