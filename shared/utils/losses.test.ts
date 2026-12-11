import { describe, expect, it } from "vitest";
import { lossRefusal } from "./losses";

const TRACKING = { gameMode: "standard", trackLosses: true } as const;
const NOT_TRACKING = { gameMode: "standard", trackLosses: false } as const;
const GAUNTLET = { gameMode: "gauntlet", trackLosses: false } as const;

/**
 * A Challenge as the Loss rule reads it, its Losses all in the current Run unless said otherwise.
 * @param status its status
 * @param losses its Losses in total
 * @param runLosses its Losses in the current Run
 * @returns the Challenge
 */
function at(status: string, losses: number, runLosses = losses) {
  return { status, losses, runLosses };
}

describe("lossRefusal", () => {
  it("lets an Open Challenge of a tracking Winnie record a Loss and take one back", () => {
    expect(lossRefusal(TRACKING, at("todo", 0), 1)).toBeNull();
    expect(lossRefusal(TRACKING, at("active", 3), 1)).toBeNull();
    expect(lossRefusal(TRACKING, at("active", 3), -1)).toBeNull();
  });

  it("refuses both ways while the Winnie does not track Losses", () => {
    expect(lossRefusal(NOT_TRACKING, at("todo", 2), 1)).toBe("losses-not-tracked");
    expect(lossRefusal(NOT_TRACKING, at("todo", 2), -1)).toBe("losses-not-tracked");
  });

  it("tracks a Gauntlet's Losses whatever Track losses says", () => {
    expect(lossRefusal(GAUNTLET, at("todo", 0), 1)).toBeNull();
    expect(lossRefusal(GAUNTLET, at("todo", 2), -1)).toBeNull();
  });

  it("locks a Won Challenge's Losses both ways", () => {
    expect(lossRefusal(TRACKING, at("won", 2), 1)).toBe("losses-locked");
    expect(lossRefusal(TRACKING, at("won", 2), -1)).toBe("losses-locked");
    expect(lossRefusal(GAUNTLET, at("won", 2), 1)).toBe("losses-locked");
  });

  it("refuses a Loss above 9999", () => {
    expect(lossRefusal(TRACKING, at("todo", 9998), 1)).toBeNull();
    expect(lossRefusal(TRACKING, at("todo", 9999), 1)).toBe("losses-at-most");
    expect(lossRefusal(TRACKING, at("todo", 9999), -1)).toBeNull();
  });

  it("never caps a Gauntlet's total Losses, which grow across Runs: its Lives bound each Run", () => {
    expect(lossRefusal(GAUNTLET, at("todo", 9999, 0), 1)).toBeNull();
    expect(lossRefusal(GAUNTLET, at("todo", 12_000, 2), 1)).toBeNull();
  });

  it("refuses an undo below 0", () => {
    expect(lossRefusal(TRACKING, at("todo", 1), -1)).toBeNull();
    expect(lossRefusal(TRACKING, at("todo", 0), -1)).toBe("no-loss-to-undo");
  });

  it("takes back in a Gauntlet only a Loss of the current Run, and in a Standard Winnie any: none after a Reset", () => {
    expect(lossRefusal(GAUNTLET, at("todo", 4, 0), -1)).toBe("no-loss-to-undo");
    expect(lossRefusal(GAUNTLET, at("todo", 4, 1), -1)).toBeNull();
    expect(lossRefusal(TRACKING, at("todo", 4, 0), -1)).toBeNull();
  });

  it("says first that the Winnie does not track Losses, then that the Challenge is Won", () => {
    expect(lossRefusal(NOT_TRACKING, at("won", 9999), 1)).toBe("losses-not-tracked");
    expect(lossRefusal(TRACKING, at("won", 0), -1)).toBe("losses-locked");
  });
});
