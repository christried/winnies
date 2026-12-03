import type { SharedChallenge, SharedWinnie } from "./shared-view";
import { describe, expect, it } from "vitest";
import { sharedSummary } from "./shared-view";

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
    expect(sharedSummary(winnie())).toEqual({
      state: "not-started",
      won: 0,
      count: 0,
      running: 0,
      countLabel: "0 Challenges",
    });
  });

  it("says 1 Challenge in the singular", () => {
    expect(sharedSummary(winnie({
      challenges: [
        challenge(),
      ],
    })).countLabel).toBe("1 Challenge");
  });

  it("counts the Won and the running Challenges of a running Winnie", () => {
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
      running: 2,
      countLabel: "4 Challenges",
    });
  });

  // A Won Challenge whose timer still says it runs is not counted as running, as the row reads it.
  it("does not count a Won Challenge as running", () => {
    const summary = sharedSummary(winnie({
      totalAccumulatedSeconds: 600,
      challenges: [
        challenge({ status: "won", runningSince: AT }),
      ],
    }));
    expect(summary.running).toBe(0);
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
