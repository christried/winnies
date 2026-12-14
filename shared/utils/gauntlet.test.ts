import type { ChallengeStatus } from "../constants";
import { describe, expect, it } from "vitest";
import { LIVES_CASES, ORDER_LOCK_CASES, PLAYABLE_CASES, SWITCH_CASES } from "../../tests/support/gauntlet-cases";
import { isResetLoss, livesFloor, livesLeft, livesRefusal, lossesTracked, orderLocked, outOfOrder, playedRun, playsInOrder, resetChallenge, resetRefusal, resetWinnie, runIsPlayed, runTimer, switchDrops, switchedGameMode, upNow } from "./gauntlet";
import { elapsedSeconds } from "./timer";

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

  it("starts at zero after a Reset of a running timer, and runs on from there (spec #791)", () => {
    // The Total Timer banked 1000 and runs since a minute ago; the Reset began the Run at 1060
    const runningSince = "2026-12-11T11:59:00.000Z";
    const reset = Date.parse("2026-12-11T12:00:00.000Z");
    const run = runTimer({ accumulatedSeconds: 1000, runningSince }, 1060);
    expect(elapsedSeconds(run, reset)).toBe(0);
    expect(elapsedSeconds(run, reset + 5000)).toBe(5);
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
  const NEVER_COMPLETE = { firstCompletedAt: null };

  it("to Gauntlet starts Run 1 and leaves the Lives to the Owner", () => {
    expect(switchedGameMode({ gameMode: "standard", ...NEVER_COMPLETE }, "gauntlet")).toEqual({
      gameMode: "gauntlet",
      runNumber: 1,
      runStartSeconds: 0,
      runPlayed: false,
      celebratedRun: null,
    });
  });

  it("to Gauntlet counts Run 1 as celebrated when the Winnie was ever Complete, since it holds everything played so far", () => {
    expect(switchedGameMode({ gameMode: "standard", firstCompletedAt: "2026-12-01T20:00:00.000Z" }, "gauntlet")).toMatchObject({
      runNumber: 1,
      celebratedRun: 1,
    });
  });

  it("to Standard puts the Lives, Per Challenge, In order and the Run back to their start", () => {
    expect(switchedGameMode({ gameMode: "gauntlet", firstCompletedAt: "2026-12-01T20:00:00.000Z" }, "standard")).toEqual({
      gameMode: "standard",
      lives: 1,
      livesPerChallenge: false,
      inOrder: false,
      runNumber: 1,
      runStartSeconds: 0,
      runPlayed: false,
      celebratedRun: null,
    });
  });

  it("is no switch to the mode the Winnie already plays by", () => {
    expect(switchedGameMode({ gameMode: "gauntlet", ...NEVER_COMPLETE }, "gauntlet")).toBeNull();
    expect(switchedGameMode({ gameMode: "standard", ...NEVER_COMPLETE }, "standard")).toBeNull();
  });
});

/**
 * A case's In order Gauntlet: its Challenges at their places, the Won ones Won.
 * @param states each Challenge's state, in the order they were added
 * @returns the Challenges as the rule reads them
 */
function rowsOf(states: readonly ("open" | "won")[]) {
  return states.map((state, index) => ({
    id: `c${index}`,
    pinned: false,
    position: index,
    status: state === "won"
      ? "won" as const
      : "todo" as const,
  }));
}

const IN_ORDER = { gameMode: "gauntlet" as const, inOrder: true };

describe.each(PLAYABLE_CASES)("in order's playable Challenge: $name", ({ challenges: states, playable }) => {
  const challenges = rowsOf(states);

  it("is the topmost Open one", () => {
    expect(upNow(IN_ORDER, challenges)?.id ?? null).toBe(playable === null
      ? null
      : `c${playable}`);
  });

  it("locks every other Open Challenge, and never a Won one", () => {
    expect(challenges.map(challenge => outOfOrder(IN_ORDER, challenges, challenge.id)))
      .toEqual(states.map((state, index) => state === "open" && index !== playable));
  });
});

describe("upNow", () => {
  it("reads the list's order, not the order the Challenges were added in", () => {
    const challenges = [
      {
        id: "added-first",
        pinned: false,
        position: 2,
        status: "todo" as const,
      },
      {
        id: "added-second",
        pinned: false,
        position: 1,
        status: "active" as const,
      },
    ];
    expect(upNow(IN_ORDER, challenges)?.id).toBe("added-second");
  });

  it("puts a Pinned Challenge first, as the list does", () => {
    const challenges = [
      ...rowsOf(["open", "open"]),
      {
        id: "pinned",
        pinned: true,
        position: 5,
        status: "todo" as const,
      },
    ];
    expect(upNow(IN_ORDER, challenges)?.id).toBe("pinned");
  });

  it("is none, and locks nothing, without In order or in a Standard Winnie", () => {
    const challenges = rowsOf(["open", "open"]);
    for (const winnie of [
      { gameMode: "gauntlet" as const, inOrder: false },
      { gameMode: "standard" as const, inOrder: true },
    ]) {
      expect(upNow(winnie, challenges)).toBeNull();
      expect(outOfOrder(winnie, challenges, "c1")).toBe(false);
    }
  });
});

describe("playsInOrder", () => {
  it("is a Gauntlet with In order on, which offers no Pin", () => {
    expect(playsInOrder({ gameMode: "gauntlet", inOrder: true })).toBe(true);
    expect(playsInOrder({ gameMode: "gauntlet", inOrder: false })).toBe(false);
    expect(playsInOrder({ gameMode: "standard", inOrder: true })).toBe(false);
  });
});

describe.each(ORDER_LOCK_CASES)("in order's lock of the order: $name", ({ inOrder, moment, locked }) => {
  it(locked
    ? "locks reordering"
    : "leaves reordering free", () => {
    expect(orderLocked({ gameMode: "gauntlet", inOrder, runPlayed: moment === "played" })).toBe(locked);
  });
});

describe("orderLocked", () => {
  it("never locks a Standard Winnie", () => {
    expect(orderLocked({ gameMode: "standard", inOrder: true, runPlayed: true })).toBe(false);
  });
});

describe("playedRun", () => {
  it("plays a Gauntlet's Run, and a Standard Winnie has none to play", () => {
    expect(playedRun({ gameMode: "gauntlet" })).toEqual({ runPlayed: true });
    expect(playedRun({ gameMode: "standard" })).toBeNull();
  });
});

describe("runIsPlayed", () => {
  // Right after a Reset: one Challenge with time from earlier Runs, one never started
  const fresh = () => ({
    runPlayed: false,
    challenges: [
      {
        status: "active" as ChallengeStatus,
        count: 0,
        runLosses: 0,
        accumulatedSeconds: 600,
        runStartSeconds: 600,
        runningSince: null as string | null,
      },
      {
        status: "todo" as ChallengeStatus,
        count: 0,
        runLosses: 0,
        accumulatedSeconds: 0,
        runStartSeconds: 0,
        runningSince: null as string | null,
      },
    ],
  });

  it("is not, right after a Reset", () => {
    expect(runIsPlayed(fresh())).toBe(false);
  });

  it.each([
    [
      "a Challenge Timer runs",
      { runningSince: "2026-12-11T12:00:00.000Z" },
    ],
    [
      "a Challenge has time in the Run",
      { accumulatedSeconds: 601 },
    ],
    [
      "a Challenge is Won",
      { status: "won" as const },
    ],
    [
      "a Counter moved",
      { count: 1 },
    ],
    [
      "a Loss was recorded",
      { runLosses: 1 },
    ],
  ])("is once %s", (_, fields) => {
    const played = fresh();
    Object.assign(played.challenges[0]!, fields);
    expect(runIsPlayed(played)).toBe(true);
  });

  it("is once the server says so", () => {
    expect(runIsPlayed({
      ...fresh(),
      runPlayed: true,
    })).toBe(true);
  });
});
