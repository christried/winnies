import type { SharedChallenge, SharedWinnie } from "./shared-view";
import { describe, expect, it } from "vitest";
import { translatorFor } from "../../tests/support/translator";
import { sharedCompleteLine, sharedSummary } from "./shared-view";

const en = translatorFor("en");
const de = translatorFor("de");

// The Shared View's summary, read off one snapshot of `/api/share/:slug` (#435, frame 17b): the Winnie state, the won
// count, the running count for the pill and the count beside the list's heading. The payload carries no Owner (#184).

const AT = "2026-10-03T18:00:00.000Z";

function challenge(fields: Partial<SharedChallenge> = {}): SharedChallenge {
  return {
    id: "c",
    game: "Celeste",
    spec: "",
    status: "todo",
    pinned: false,
    position: 0,
    target: 0,
    count: 0,
    accumulatedSeconds: 0,
    runningSince: null,
    ...fields,
  };
}

function winnie(fields: Partial<SharedWinnie> = {}): SharedWinnie {
  return {
    name: "Kitty vs. the world",
    totalAccumulatedSeconds: 0,
    totalRunningSince: null,
    firstCompletedAt: null,
    createdAt: AT,
    challenges: [],
    ...fields,
  };
}

describe("the Shared View's summary", () => {
  it("reads an empty, never started Winnie as Not started with 0 Challenges", () => {
    expect(sharedSummary(en, winnie())).toEqual({
      state: "not-started",
      won: 0,
      count: 0,
      countLabel: "0 Challenges",
    });
  });

  it("says 1 Challenge in the singular", () => {
    expect(sharedSummary(en, winnie({
      challenges: [
        challenge(),
      ],
    })).countLabel).toBe("1 Challenge");
  });

  it("counts the Won Challenges of a running Winnie", () => {
    const summary = sharedSummary(en, winnie({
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
      countLabel: "4 Challenges",
    });
  });

  // A Won Challenge whose timer still says it runs is Won, as the row reads it.
  it("counts a Won Challenge whose timer still runs as Won", () => {
    const summary = sharedSummary(en, winnie({
      totalAccumulatedSeconds: 600,
      challenges: [
        challenge({ status: "won", runningSince: AT }),
      ],
    }));
    expect(summary.won).toBe(1);
    expect(summary.state).toBe("complete");
  });

  it("reads a stopped Winnie that has run as Paused", () => {
    expect(sharedSummary(en, winnie({
      totalAccumulatedSeconds: 60,
      challenges: [
        challenge(),
      ],
    })).state).toBe("paused");
  });

  it("counts in German, whatever the Owner speaks", () => {
    expect(sharedSummary(de, winnie()).countLabel).toBe("0 Challenges");
    expect(sharedSummary(de, winnie({
      challenges: [
        challenge(),
      ],
    })).countLabel).toBe("1 Challenge");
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
