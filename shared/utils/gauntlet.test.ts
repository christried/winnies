import { describe, expect, it } from "vitest";
import { LIVES_CASES, SWITCH_CASES } from "../../tests/support/gauntlet-cases";
import { isResetLoss, livesFloor, livesLeft, livesRefusal, lossesTracked, resetChallenge, resetRefusal, resetWinnie, runTimer, switchDrops, switchedGameMode } from "./gauntlet";

/**
 * A case's Gauntlet as the rule reads it.
 * @param lives how many Losses its Run can take
 * @param livesPerChallenge whether they are Per Challenge
 * @param runLosses each Challenge's Losses in the Run, in list order
 * @returns the Winnie and its Challenges, named by their place
 */
function gauntletOf(lives: number, livesPerChallenge: boolean, runLosses: readonly number[]) {
  return {
    winnie: { gameMode: "gauntlet" as const, lives, livesPerChallenge },
    challenges: runLosses.map((losses, index) => ({ id: `c${index}`, runLosses: losses })),
  };
}

describe.each(LIVES_CASES)("the Gauntlet rule: $name", ({ lives, livesPerChallenge, runLosses, left, reset, floor }) => {
  const { winnie, challenges } = gauntletOf(lives, livesPerChallenge, runLosses);

  it("counts the Lives left", () => {
    const counted = typeof left === "number"
      ? livesLeft(winnie, challenges)
      : challenges.map(challenge => livesLeft(winnie, challenges, challenge.id));
    expect(counted).toEqual(left);
  });

  it("knows which Loss is the Reset", () => {
    expect(challenges.map(challenge => isResetLoss(winnie, challenges, challenge.id))).toEqual(reset);
  });

  it("asks the Owner to confirm the Reset, and only the Reset", () => {
    expect(challenges.map(challenge => resetRefusal(winnie, challenges, challenge.id, false)))
      .toEqual(reset.map(isReset => isReset
        ? "reset-not-confirmed"
        : null));
    expect(challenges.map(challenge => resetRefusal(winnie, challenges, challenge.id, true)))
      .toEqual(reset.map(isReset => isReset
        ? null
        : "reset-not-due"));
  });

  it("sets the floor of the Lives", () => {
    expect(livesFloor(livesPerChallenge, challenges).min).toBe(floor);
  });

  it("refuses Lives below the floor and takes the floor", () => {
    const at = livesFloor(livesPerChallenge, challenges);
    expect(livesRefusal(floor, at)).toBeNull();
    expect(livesRefusal(floor - 1, at)).toBe(floor > 1
      ? "lives-below-floor"
      : "lives-out-of-range");
  });
});

describe("livesFloor", () => {
  it("names the Losses it comes from: Shared all of the Run's, Per Challenge the Challenge with the most", () => {
    const challenges = [
      { id: "a", runLosses: 1 },
      { id: "b", runLosses: 3 },
      { id: "c", runLosses: 2 },
    ];
    expect(livesFloor(false, challenges)).toEqual({ min: 7, lost: 6, challenge: null });
    expect(livesFloor(true, challenges)).toEqual({
      min: 4,
      lost: 3,
      challenge: { id: "b", runLosses: 3 },
    });
  });

  it("is 1 for a Run without a Loss, and for a Winnie without Challenges", () => {
    expect(livesFloor(true, [
      { id: "a", runLosses: 0 },
    ])).toEqual({ min: 1, lost: 0, challenge: null });
    expect(livesFloor(false, [])).toEqual({ min: 1, lost: 0, challenge: null });
  });
});

describe("livesRefusal", () => {
  const NONE_LOST = livesFloor(false, []);

  it("takes every whole number from 1 to 99", () => {
    expect(livesRefusal(1, NONE_LOST)).toBeNull();
    expect(livesRefusal(99, NONE_LOST)).toBeNull();
  });

  it("refuses 0, 100 and anything but a whole number, before the floor", () => {
    expect(livesRefusal(0, NONE_LOST)).toBe("lives-out-of-range");
    expect(livesRefusal(100, NONE_LOST)).toBe("lives-out-of-range");
    expect(livesRefusal(2.5, NONE_LOST)).toBe("lives-out-of-range");
    expect(livesRefusal(Number.NaN, NONE_LOST)).toBe("lives-out-of-range");
    expect(livesRefusal(0, livesFloor(false, [
      { id: "a", runLosses: 4 },
    ]))).toBe("lives-out-of-range");
  });
});

describe("lossesTracked", () => {
  it("is always true for a Gauntlet, and Track losses for a Standard Winnie", () => {
    expect(lossesTracked({ gameMode: "gauntlet", trackLosses: false })).toBe(true);
    expect(lossesTracked({ gameMode: "gauntlet", trackLosses: true })).toBe(true);
    expect(lossesTracked({ gameMode: "standard", trackLosses: true })).toBe(true);
    expect(lossesTracked({ gameMode: "standard", trackLosses: false })).toBe(false);
  });
});

describe("isResetLoss", () => {
  it("is never a Standard Winnie's, whatever its Lives say", () => {
    const winnie = { gameMode: "standard" as const, lives: 1, livesPerChallenge: false };
    expect(isResetLoss(winnie, [
      { id: "a", runLosses: 0 },
    ], "a")).toBe(false);
  });
});

describe("resetRefusal", () => {
  it("refuses a confirmation in a Standard Winnie, which has no Reset", () => {
    const winnie = { gameMode: "standard" as const, lives: 1, livesPerChallenge: false };
    const challenges = [
      { id: "a", runLosses: 0 },
    ];
    expect(resetRefusal(winnie, challenges, "a", false)).toBeNull();
    expect(resetRefusal(winnie, challenges, "a", true)).toBe("reset-not-due");
  });
});

describe("the Reset", () => {
  const NOW = Date.parse("2026-12-11T12:00:00.000Z");
  const TEN_SECONDS_AGO = new Date(NOW - 10_000).toISOString();

  it("opens every Challenge, its Counter at zero, its timer paused with nothing to resume and its Run at the start", () => {
    expect(resetChallenge({
      status: "won",
      count: 120,
      accumulatedSeconds: 300,
      runningSince: null,
    }, NOW)).toEqual({
      status: "active",
      count: 0,
      accumulatedSeconds: 300,
      runningSince: null,
      resumeOnStart: false,
      runLosses: 0,
      runStartSeconds: 300,
    });
  });

  it("banks a running Challenge Timer's time, so its time in the new Run starts at zero", () => {
    expect(resetChallenge({
      status: "active",
      count: 3,
      accumulatedSeconds: 50,
      runningSince: TEN_SECONDS_AGO,
    }, NOW)).toMatchObject({ accumulatedSeconds: 60, runningSince: null, runStartSeconds: 60 });
  });

  it("leaves a Challenge that has never run not started", () => {
    expect(resetChallenge({
      status: "todo",
      count: 0,
      accumulatedSeconds: 0,
      runningSince: null,
    }, NOW)).toMatchObject({ status: "todo", runStartSeconds: 0 });
  });

  it("starts the next Run at the Total Timer's time, unplayed, and leaves the Total Timer running", () => {
    expect(resetWinnie({ runNumber: 4, totalAccumulatedSeconds: 100, totalRunningSince: TEN_SECONDS_AGO }, NOW)).toEqual({
      runNumber: 5,
      runStartSeconds: 110,
      runPlayed: false,
    });
    expect(resetWinnie({ runNumber: 1, totalAccumulatedSeconds: 100, totalRunningSince: null }, NOW))
      .toMatchObject({ runNumber: 2, runStartSeconds: 100 });
  });
});

describe("runTimer", () => {
  it("is a timer's time since the Run began, running as the timer runs", () => {
    const runningSince = "2026-12-11T11:59:50.000Z";
    expect(runTimer({ accumulatedSeconds: 300, runningSince }, 240)).toEqual({ accumulatedSeconds: 60, runningSince });
    expect(runTimer({ accumulatedSeconds: 300, runningSince: null }, 300)).toEqual({ accumulatedSeconds: 0, runningSince: null });
  });

  it("is never below zero", () => {
    expect(runTimer({ accumulatedSeconds: 10, runningSince: null }, 40).accumulatedSeconds).toBe(0);
  });
});

describe.each(SWITCH_CASES)("switching the Game Mode: $name", ({ from, to, drops }) => {
  it(drops
    ? "drops something, so it asks first"
    : "drops nothing, so it happens at once", () => {
    expect(switchDrops(from, to)).toBe(drops);
  });
});

describe("switchedGameMode", () => {
  it("to Gauntlet starts Run 1 and leaves the Lives to the Owner", () => {
    expect(switchedGameMode("standard", "gauntlet")).toEqual({
      gameMode: "gauntlet",
      runNumber: 1,
      runStartSeconds: 0,
      runPlayed: false,
      celebratedRun: null,
    });
  });

  it("to Standard puts the Lives, Per Challenge and the Run back to their start", () => {
    expect(switchedGameMode("gauntlet", "standard")).toEqual({
      gameMode: "standard",
      lives: 1,
      livesPerChallenge: false,
      runNumber: 1,
      runStartSeconds: 0,
      runPlayed: false,
      celebratedRun: null,
    });
  });

  it("is no switch to the mode the Winnie already plays by", () => {
    expect(switchedGameMode("gauntlet", "gauntlet")).toBeNull();
    expect(switchedGameMode("standard", "standard")).toBeNull();
  });
});
