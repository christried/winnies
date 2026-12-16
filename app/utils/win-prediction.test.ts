import type { PredictedWinnie, WinPredictedWinnie } from "./win-prediction";
import { describe, expect, it } from "vitest";
import { predictLoss, predictReset, predictWin } from "./win-prediction";

// What the Workspace shows of a Won or an un-win before the server answered (#521): the Challenge by the shared rules,
// and every timer stopped by a Won that makes the Winnie Complete.

const NOW = Date.parse("2026-10-03T18:10:00.000Z");
const TEN_SECONDS_AGO = "2026-10-03T18:09:50.000Z";

function challenge(id: string, fields: Partial<PredictedWinnie["challenges"][number]> = {}) {
  return {
    id,
    status: "todo" as const,
    count: 0,
    target: 0,
    accumulatedSeconds: 0,
    runningSince: null,
    resumeOnStart: false,
    ...fields,
  };
}

function winnie(challenges: PredictedWinnie["challenges"]): WinPredictedWinnie {
  return {
    totalAccumulatedSeconds: 100,
    totalRunningSince: TEN_SECONDS_AGO,
    challenges,
    players: [],
    assignments: [],
  };
}

describe("predictWin", () => {
  it("wins the Challenge and stops its timer; the Total Timer and the other Challenge Timers run on", () => {
    const run = winnie([
      challenge("a", {
        status: "active",
        accumulatedSeconds: 5,
        runningSince: TEN_SECONDS_AGO,
        resumeOnStart: true,
      }),
      challenge("b", { status: "active", runningSince: TEN_SECONDS_AGO }),
    ]);

    predictWin(run, "a", true, NOW);

    expect(run.challenges[0]).toMatchObject({
      status: "won",
      accumulatedSeconds: 15,
      runningSince: null,
      resumeOnStart: false,
    });
    expect(run.challenges[1]).toMatchObject({ status: "active", accumulatedSeconds: 0, runningSince: TEN_SECONDS_AGO });
    expect(run).toMatchObject({ totalAccumulatedSeconds: 100, totalRunningSince: TEN_SECONDS_AGO });
  });

  it("stops every timer when the Won makes the Winnie Complete", () => {
    const run = winnie([
      challenge("a", { status: "won", accumulatedSeconds: 7 }),
      challenge("b", { status: "active", runningSince: TEN_SECONDS_AGO }),
    ]);

    predictWin(run, "b", true, NOW);

    expect(run.challenges.map(c => [c.status, c.accumulatedSeconds, c.runningSince])).toEqual([
      ["won", 7, null],
      ["won", 10, null],
    ]);
    expect(run).toMatchObject({ totalAccumulatedSeconds: 110, totalRunningSince: null });
  });

  it("un-wins a Challenge with its Counter one below its Target and restarts no timer", () => {
    const run = {
      ...winnie([
        challenge("a", { status: "won", count: 3, target: 3 }),
      ]),
      totalRunningSince: null,
    };

    predictWin(run, "a", false, NOW);

    expect(run.challenges[0]).toMatchObject({ status: "todo", count: 2, runningSince: null });
    expect(run).toMatchObject({ totalAccumulatedSeconds: 100, totalRunningSince: null });
  });

  it("changes nothing for a Challenge the Winnie does not have", () => {
    const run = winnie([
      challenge("a"),
    ]);

    predictWin(run, "x", true, NOW);

    expect(run).toEqual(winnie([
      challenge("a"),
    ]));
  });
});

describe("predictLoss", () => {
  const winnieWith = (trackLosses: boolean, status: string, losses: number) => ({
    gameMode: "standard" as const,
    trackLosses,
    lives: 1,
    livesPerChallenge: false,
    challenges: [
      {
        id: "a",
        status,
        losses,
        runLosses: 0,
      },
      {
        id: "b",
        status: "todo",
        losses: 4,
        runLosses: 0,
      },
    ],
  });
  const gauntletWith = (lives: number, runLosses: number) => ({
    gameMode: "gauntlet" as const,
    trackLosses: false,
    lives,
    livesPerChallenge: false,
    challenges: [
      {
        id: "a",
        status: "todo",
        losses: runLosses + 3,
        runLosses,
      },
      {
        id: "b",
        status: "todo",
        losses: 0,
        runLosses: 0,
      },
    ],
  });

  it("in a Gauntlet, counts the Loss in the Run and in total, and Undo takes it from both", () => {
    const winnie = gauntletWith(3, 0);

    predictLoss(winnie, "a", 1);
    expect(winnie.challenges[0]).toMatchObject({ losses: 4, runLosses: 1 });

    predictLoss(winnie, "a", -1);
    expect(winnie.challenges[0]).toMatchObject({ losses: 3, runLosses: 0 });
  });

  it("in a Gauntlet, changes nothing for the Loss that would take the last Life, which the server refuses", () => {
    const winnie = gauntletWith(2, 1);

    predictLoss(winnie, "b", 1);

    expect(winnie.challenges.map(c => c.runLosses)).toEqual([1, 0]);
    expect(winnie.challenges.map(c => c.losses)).toEqual([4, 0]);
  });

  it("in a Standard Winnie, leaves the Run's Losses alone", () => {
    const winnie = winnieWith(true, "todo", 2);

    predictLoss(winnie, "a", 1);

    expect(winnie.challenges[0]).toMatchObject({ losses: 3, runLosses: 0 });
  });

  it("records a Loss and takes one back on that Challenge only", () => {
    const winnie = winnieWith(true, "active", 2);

    predictLoss(winnie, "a", 1);
    expect(winnie.challenges.map(c => c.losses)).toEqual([3, 4]);

    predictLoss(winnie, "a", -1);
    expect(winnie.challenges.map(c => c.losses)).toEqual([2, 4]);
  });

  it("changes nothing where the server refuses: not tracking, Won, 9999 and 0", () => {
    const cases = [
      [
        winnieWith(false, "todo", 2),
        1,
      ],
      [
        winnieWith(true, "won", 2),
        1,
      ],
      [
        winnieWith(true, "todo", 9999),
        1,
      ],
      [
        winnieWith(true, "todo", 0),
        -1,
      ],
    ] as const;

    for (const [winnie, step] of cases) {
      const before = winnie.challenges[0]!.losses;
      predictLoss(winnie, "a", step);
      expect(winnie.challenges[0]!.losses).toBe(before);
    }
  });
});

describe("predictReset", () => {
  /**
   * Frame 25f's Gauntlet in Run 4, one Life left of 5, Shared, the Total Timer running: Elden Ring running, Mario's
   * Counter at 87, Cuphead Won.
   * @returns the Gauntlet
   */
  function lastLife() {
    const row = (id: string, fields: object) => ({
      id,
      status: "active" as "todo" | "active" | "won",
      count: 0,
      target: 0,
      accumulatedSeconds: 100,
      runningSince: null as string | null,
      resumeOnStart: false,
      losses: 3,
      runLosses: 0,
      runStartSeconds: 40,
      ...fields,
    });
    return {
      gameMode: "gauntlet" as const,
      trackLosses: false,
      lives: 5,
      livesPerChallenge: false,
      runNumber: 4,
      runStartSeconds: 500,
      runPlayed: true,
      totalAccumulatedSeconds: 900,
      totalRunningSince: TEN_SECONDS_AGO as string | null,
      challenges: [
        row("elden", {
          runLosses: 2,
          losses: 9,
          runningSince: TEN_SECONDS_AGO,
          resumeOnStart: false,
        }),
        row("mario", { runLosses: 1, target: 120, count: 87 }),
        row("celeste", { runLosses: 1 }),
        row("cuphead", { status: "won" }),
      ],
    };
  }

  it("counts the Loss and opens the next Run, as the server will", () => {
    const winnie = lastLife();

    predictReset(winnie, "celeste", 4, NOW);

    expect(winnie).toMatchObject({
      runNumber: 5,
      runStartSeconds: 910,
      runPlayed: false,
      totalRunningSince: TEN_SECONDS_AGO,
    });
    expect(winnie.challenges.map(c => [
      c.id,
      c.status,
      c.count,
      c.runningSince,
      c.runLosses,
      c.losses,
      c.accumulatedSeconds,
      c.runStartSeconds,
    ])).toEqual([
      [
        "elden",
        "active",
        0,
        null,
        0,
        9,
        110,
        110,
      ],
      [
        "mario",
        "active",
        0,
        null,
        0,
        3,
        100,
        100,
      ],
      [
        "celeste",
        "active",
        0,
        null,
        0,
        4,
        100,
        100,
      ],
      [
        "cuphead",
        "active",
        0,
        null,
        0,
        3,
        100,
        100,
      ],
    ]);
  });

  it("made again on the next Run never resets twice, also with one Life, which is always the last", () => {
    const winnie = {
      ...lastLife(),
      lives: 1,
      challenges: lastLife().challenges.map(c => ({ ...c, runLosses: 0 })),
    };
    predictReset(winnie, "celeste", 4, NOW);
    const once = structuredClone(winnie);

    predictReset(winnie, "celeste", 4, NOW);

    expect(winnie).toEqual(once);
  });

  it("forgets who won every Challenge (#799), and keeps them where it changes nothing", () => {
    const cupheadWinner = {
      challengeId: "cuphead",
      playerId: "lars",
      name: "Lars",
      initials: "L",
      all: false,
    };
    const winnie = {
      ...lastLife(),
      winners: [cupheadWinner],
    };
    const refused = {
      ...lastLife(),
      lives: 9,
      winners: [cupheadWinner],
    };

    predictReset(winnie, "celeste", 4, NOW);
    predictReset(refused, "celeste", 4, NOW);

    expect(winnie.winners).toEqual([]);
    expect(refused.winners).toEqual([cupheadWinner]);
  });

  it("does nothing for a Loss that is no Reset", () => {
    const winnie = {
      ...lastLife(),
      lives: 9,
    };
    const before = structuredClone(winnie);

    predictReset(winnie, "celeste", 4, NOW);

    expect(winnie).toEqual(before);
  });
});
