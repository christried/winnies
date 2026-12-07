import { describe, expect, it } from "vitest";
import { heroCuts } from "./cuts.mjs";

// The hero clip's cut list (#578, spec #565): which game's footage shows under the Overlay from which frame on.
const FOOTAGE = {
  "fortnite": 8.033,
  "fall-guys": 6.233,
  "falling-platforms": 6.567,
  "league-of-legends": 7.3,
};

describe("the hero clip's cuts", () => {
  it("cuts between Fortnite, Fall Guys, Falling Platforms and League of Legends, 5.5 s each at 30 frames a second", () => {
    expect(heroCuts(FOOTAGE)).toEqual([
      { game: "fortnite", at: 0, frames: 165 },
      { game: "fall-guys", at: 165, frames: 165 },
      { game: "falling-platforms", at: 330, frames: 165 },
      { game: "league-of-legends", at: 495, frames: 165 },
    ]);
  });

  it("refuses a game whose footage is shorter than its shot", () => {
    expect(() => heroCuts({ ...FOOTAGE, "fall-guys": 5.4 })).toThrow(/fall-guys/);
  });

  it("refuses a game that has no footage", () => {
    const { fortnite: _, ...rest } = FOOTAGE;

    expect(() => heroCuts(rest)).toThrow(/fortnite/);
  });
});
