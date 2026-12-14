import type { SharedChallenge, SharedWinnie } from "./shared-view";
import { describe, expect, it } from "vitest";
import { elapsedSeconds } from "../../shared/utils/timer";
import { translatorFor } from "../../tests/support/translator";
import { runView, sharedCompleteLine, sharedGauntlet, sharedSummary, statusChip } from "./shared-view";

const en = translatorFor("en");
const de = translatorFor("de");

// The Shared View's summary, read off one snapshot of `/api/share/:code` (#435, frame 17b): the Winnie state, the won
// count and the Challenge count. No count beside the list's heading (#572). The payload carries no Owner (#184).

const AT = "2026-10-03T18:00:00.000Z";

function challenge(fields: Partial<SharedChallenge> = {}): SharedChallenge {
  return {
    id: "c",
    game: "Celeste",
    spec: "",
    note: null,
    status: "todo",
    pinned: false,
    position: 0,
    target: 0,
    count: 0,
    losses: 0,
    accumulatedSeconds: 0,
    runningSince: null,
    ...fields,
  };
}

function winnie(fields: Partial<SharedWinnie> = {}): SharedWinnie {
  return {
    name: "Kitty vs. the world",
    trackLosses: false,
    briefing: null,
    totalAccumulatedSeconds: 0,
    totalRunningSince: null,
    givenUpAt: null,
    firstCompletedAt: null,
    createdAt: AT,
    challenges: [],
    ...fields,
  };
}

describe("the Shared View's summary", () => {
  it("reads an empty, never started Winnie as Not started with 0 Challenges", () => {
    expect(sharedSummary(winnie())).toEqual({
      state: "not-started",
      won: 0,
      count: 0,
    });
  });

  it("counts the Won Challenges of a running Winnie", () => {
    const summary = sharedSummary(winnie({
      totalAccumulatedSeconds: 600,
      totalRunningSince: AT,
      challenges: [
        challenge({ status: "active", runningSince: AT }),
        challenge({ status: "active", runningSince: AT }),
        challenge({ status: "active", accumulatedSeconds: 30 }),
        challenge({ status: "won", accumulatedSeconds: 90 }),
      ],
    }));
    expect(summary).toEqual({
      state: "running",
      won: 1,
      count: 4,
    });
  });

  // A Won Challenge whose timer still says it runs is Won, as the row reads it.
  it("counts a Won Challenge whose timer still runs as Won", () => {
    const summary = sharedSummary(winnie({
      totalAccumulatedSeconds: 600,
      challenges: [
        challenge({ status: "won", runningSince: AT }),
      ],
    }));
    expect(summary.won).toBe(1);
    expect(summary.state).toBe("complete");
  });

  it("reads a stopped Winnie that has run as Paused", () => {
    expect(sharedSummary(winnie({
      totalAccumulatedSeconds: 60,
      challenges: [
        challenge(),
      ],
    })).state).toBe("paused");
  });
});

// The line on the Shared View's Complete card (frame 17i), without the Owner the handoff names (#184).
describe("sharedCompleteLine", () => {
  it("says how many Challenges were Won and where the Total Timer stopped", () => {
    expect(sharedCompleteLine(en, 8, 52327)).toBe("8 Challenges Won. The Total Timer stopped at 14:32:07.");
  });

  it("says one Challenge in the singular, and the time under an hour as MM:SS", () => {
    expect(sharedCompleteLine(en, 1, 125)).toBe("1 Challenge Won. The Total Timer stopped at 02:05.");
  });

  it("says it in German", () => {
    expect(sharedCompleteLine(de, 8, 52327)).toBe("8 Challenges gewonnen. Der Gesamt-Timer blieb bei 14:32:07 stehen.");
    expect(sharedCompleteLine(de, 1, 125)).toBe("1 Challenge gewonnen. Der Gesamt-Timer blieb bei 02:05 stehen.");
  });
});

describe("statusChip", () => {
  it("says Running with the timer on a running row", () => {
    expect(statusChip("running")).toEqual({ word: "shared.list.status.running", icon: "timer", tone: "running" });
  });

  it("says Paused with the pause bars on a row whose timer has counted", () => {
    expect(statusChip("paused")).toEqual({ word: "shared.list.status.paused", icon: "pause", tone: "paused" });
  });

  it("says Won with the check on a Won row", () => {
    expect(statusChip("complete")).toEqual({ word: "shared.list.status.won", icon: "check_circle", tone: "won" });
  });

  it("shows nothing on a row never started", () => {
    expect(statusChip("notStarted")).toBeNull();
  });

  it("says Not started with the empty circle in Minimal, on a desktop as on a phone (frame 26e)", () => {
    expect(statusChip("notStarted", "minimal")).toEqual({ word: "shared.list.status.notStarted", icon: "radio_button_unchecked", tone: "not-started" });
  });

  it("says the other states in Minimal as in Kawaii", () => {
    expect(statusChip("running", "minimal")).toEqual(statusChip("running"));
    expect(statusChip("complete", "minimal")).toEqual({ word: "shared.list.status.won", icon: "check_circle", tone: "won" });
    expect(statusChip("givenUp", "minimal")).toBeNull();
  });
});

describe("a Gauntlet on the Shared View and the Overlay (spec #698, #737)", () => {
  const RESET = { endedRun: 4, game: "Celeste", endedAt: AT };
  const gauntlet = (fields: Partial<SharedWinnie> = {}) => winnie({
    gameMode: "gauntlet",
    lives: 5,
    livesPerChallenge: false,
    runNumber: 5,
    runStartSeconds: 3000,
    runPlayed: false,
    lastReset: RESET,
    totalAccumulatedSeconds: 3600,
    totalRunningSince: AT,
    challenges: [
      challenge({
        id: "a",
        losses: 6,
        runLosses: 2,
        accumulatedSeconds: 900,
        runStartSeconds: 600,
      }),
      challenge({
        id: "b",
        losses: 1,
        runLosses: 1,
        accumulatedSeconds: 60,
        runStartSeconds: 60,
      }),
    ],
    ...fields,
  });

  it("reads the line under the name: the Run, the Lives and the pool's Lives left", () => {
    expect(sharedGauntlet(gauntlet())?.line).toEqual({
      runNumber: 5,
      lives: 5,
      livesPerChallenge: false,
      left: 2,
    });
  });

  it("reads the Run's time off the Total Timer, from the Run's start", () => {
    expect(sharedGauntlet(gauntlet())?.run).toEqual({ accumulatedSeconds: 600, runningSince: AT });
  });

  it("gives each row its own Lives only Per Challenge", () => {
    expect(sharedGauntlet(gauntlet())?.rowLives("a")).toBeUndefined();
    const perChallenge = sharedGauntlet(gauntlet({ livesPerChallenge: true }));
    expect(perChallenge?.rowLives("a")).toEqual({ lives: 5, left: 3 });
    expect(perChallenge?.rowLives("b")).toEqual({ lives: 5, left: 4 });
  });

  it("carries the last Reset for its banner and line", () => {
    expect(sharedGauntlet(gauntlet())?.reset.lastReset).toEqual(RESET);
  });

  it("is nothing for a Standard Winnie", () => {
    expect(sharedGauntlet(winnie())).toBeNull();
    expect(sharedGauntlet(winnie({ gameMode: "standard" }))).toBeNull();
  });

  it("reads the Run's time at 0:00 right after a Reset of a running Total Timer, and runs on (spec #791)", () => {
    // The Total Timer banked 3600 and runs since AT; the Reset came a minute later, at 3660
    const run = sharedGauntlet(gauntlet({ runStartSeconds: 3660 }))!.run;
    const reset = Date.parse(AT) + 60_000;
    expect(elapsedSeconds(run, reset)).toBe(0);
    expect(elapsedSeconds(run, reset + 90_000)).toBe(90);
  });

  it("shows a Challenge as it stands in the Run: its Losses and its time in the Run, with no totals", () => {
    expect(runView(challenge({
      losses: 6,
      runLosses: 2,
      accumulatedSeconds: 900,
      runStartSeconds: 600,
      runningSince: AT,
    }))).toMatchObject({
      losses: 2,
      accumulatedSeconds: 300,
      runStartSeconds: 0,
      runningSince: AT,
    });
  });
});
