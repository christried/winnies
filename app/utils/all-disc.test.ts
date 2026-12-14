import { describe, expect, it } from "vitest";
import { allDiscFill } from "./all-disc";

// All's disc (#798, spec #791 story 29): a filled disc of equal slices, one per Player in their colour, in the team's
// order, clockwise from the top.

describe("allDiscFill", () => {
  it("cuts one equal slice per Player, in the team's order", () => {
    expect(allDiscFill([3, 0, 7, 11])).toBe("conic-gradient(var(--player-4) 0% 25%, var(--player-1) 25% 50%, var(--player-8) 50% 75%, var(--player-12) 75% 100%)");
  });

  it("fills the whole disc with one Player's colour", () => {
    expect(allDiscFill([5])).toBe("var(--player-6)");
  });

  it("cuts slices that need no round number, and twelve", () => {
    expect(allDiscFill([0, 1, 2])).toBe("conic-gradient(var(--player-1) 0% 33.3333%, var(--player-2) 33.3333% 66.6667%, var(--player-3) 66.6667% 100%)");
    expect(allDiscFill([
      ...Array.from({ length: 12 }).keys(),
    ]).match(/var\(--player-\d+\)/g)).toEqual([
      "var(--player-1)",
      "var(--player-2)",
      "var(--player-3)",
      "var(--player-4)",
      "var(--player-5)",
      "var(--player-6)",
      "var(--player-7)",
      "var(--player-8)",
      "var(--player-9)",
      "var(--player-10)",
      "var(--player-11)",
      "var(--player-12)",
    ]);
  });

  it("takes the fill a surface gives each colour, as the Overlay's deepened ones", () => {
    expect(allDiscFill([2, 0], colour => `var(--ov-player-${colour + 1})`)).toBe("conic-gradient(var(--ov-player-3) 0% 50%, var(--ov-player-1) 50% 100%)");
  });

  it("is an empty well without a team", () => {
    expect(allDiscFill([])).toBe("var(--color-surface-sunken)");
  });
});
