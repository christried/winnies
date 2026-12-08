import type { PredictedWinnie } from "./win-prediction";
import { describe, expect, it } from "vitest";
import { predictLoss, predictWin } from "./win-prediction";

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

function winnie(challenges: PredictedWinnie["challenges"]): PredictedWinnie {
  return { totalAccumulatedSeconds: 100, totalRunningSince: TEN_SECONDS_AGO, challenges };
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
    trackLosses,
    challenges: [
      { id: "a", status, losses },
      { id: "b", status: "todo", losses: 4 },
    ],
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
