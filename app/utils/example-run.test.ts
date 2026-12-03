import type { ExampleRunState } from "./example-run";
import { describe, expect, it } from "vitest";
import { elapsedSeconds } from "../../shared/utils/timer";
import { winnieState } from "../../shared/utils/winnie-state";
import {
  EXAMPLE_SCRIPT,
  exampleOverlayCard,
  exampleRunAfter,
  exampleRunAt,
  exampleRunSample,
  exampleRunStep,
  exampleShareAddress,
  exampleSharedView,
  exampleWorkspaceCard,
} from "./example-run";
import { sharedSummary } from "./shared-view";

// The Landing's example run (#462, spec #456): a script, not a Winnie. Every expected value below is worked out by hand
// from the handoff's sample (LandingPage.dc.html `DATA`) and the script's own times.

const iso = (seconds: number) => new Date(seconds * 1000).toISOString();
const challenge = (state: ExampleRunState, id: string) => state.winnie.challenges.find(c => c.id === id)!;
const wonIds = (state: ExampleRunState) => state.winnie.challenges.filter(c => c.status === "won").map(c => c.id);

describe("the sample", () => {
  it("is the handoff's Winnie: eight Challenges, three Won, Elden Ring running", () => {
    const { winnie, step } = exampleRunSample(0);

    expect(step).toBe(0);
    expect(winnie.name).toBe("Kitty vs. the world");
    expect(winnie.challenges.map(c => c.game)).toEqual([
      "Elden Ring",
      "Super Mario 64",
      "Cuphead",
      "Celeste",
      "Dark Souls III",
      "Hollow Knight",
      "Hades",
      "Tetris Effect",
    ]);
    expect(wonIds({ winnie, step })).toEqual(["hollow-knight", "hades", "tetris-effect"]);
    expect(winnie.challenges[0]).toMatchObject({
      pinned: true,
      accumulatedSeconds: 11564,
      runningSince: iso(0),
    });
    expect(winnie.challenges[1]).toMatchObject({ count: 87, target: 120, runningSince: null });
    expect(winnie).toMatchObject({
      totalAccumulatedSeconds: 52327,
      totalRunningSince: iso(0),
      firstCompletedAt: null,
    });
    expect(winnieState(winnie)).toBe("running");
  });

  it("starts its running timers at the time it is asked for", () => {
    const { winnie } = exampleRunSample(90_000);

    expect(winnie.totalRunningSince).toBe(iso(90));
    expect(winnie.challenges[0]!.runningSince).toBe(iso(90));
  });
});

describe("each step's state", () => {
  it("step 0 is the sample", () => {
    expect(exampleRunAt(0)).toEqual(exampleRunSample(0));
  });

  it("step 1: Elden Ring is Won 3 s in, and with nothing running the Total Timer pauses", () => {
    const state = exampleRunAt(1);

    expect(challenge(state, "elden-ring")).toMatchObject({ status: "won", accumulatedSeconds: 11567, runningSince: null });
    expect(state.winnie).toMatchObject({ totalAccumulatedSeconds: 52330, totalRunningSince: null });
    expect(winnieState(state.winnie)).toBe("paused");
    expect(state.step).toBe(1);
  });

  it("step 2: Celeste starts, and the Total Timer with it", () => {
    const state = exampleRunAt(2);

    expect(challenge(state, "celeste")).toMatchObject({
      status: "active",
      accumulatedSeconds: 0,
      runningSince: iso(9),
    });
    expect(state.winnie.totalRunningSince).toBe(iso(9));
  });

  it("step 3: Celeste is Won after 4 s", () => {
    const state = exampleRunAt(3);

    expect(challenge(state, "celeste")).toMatchObject({ status: "won", accumulatedSeconds: 4, runningSince: null });
    expect(state.winnie).toMatchObject({ totalAccumulatedSeconds: 52334, totalRunningSince: null });
  });

  it("steps 4 to 8: Cuphead starts and its Counter climbs 14, 16, 18 to its Target, which wins it", () => {
    expect(challenge(exampleRunAt(4), "cuphead")).toMatchObject({
      count: 12,
      runningSince: iso(19),
    });
    expect([5, 6, 7, 8].map(step => challenge(exampleRunAt(step), "cuphead").count)).toEqual([14, 16, 18, 19]);
    expect(challenge(exampleRunAt(7), "cuphead").status).toBe("active");
    expect(challenge(exampleRunAt(8), "cuphead")).toMatchObject({ status: "won", accumulatedSeconds: 6488, runningSince: null });
    expect(exampleRunAt(8).winnie).toMatchObject({ totalAccumulatedSeconds: 52340, totalRunningSince: null });
  });

  it("steps 9 to 13: Super Mario 64 starts and counts 96, 104, 112 to 120, which wins it", () => {
    expect(challenge(exampleRunAt(9), "super-mario-64").runningSince).toBe(iso(31));
    expect([10, 11, 12, 13].map(step => challenge(exampleRunAt(step), "super-mario-64").count)).toEqual([96, 104, 112, 120]);
    expect(challenge(exampleRunAt(13), "super-mario-64")).toMatchObject({ status: "won", accumulatedSeconds: 14476 });
  });

  it("steps 14 and 15: Dark Souls III starts and is Won, which makes the Winnie Complete", () => {
    expect(challenge(exampleRunAt(14), "dark-souls-3").runningSince).toBe(iso(43));
    expect(winnieState(exampleRunAt(14).winnie)).toBe("running");

    const state = exampleRunAt(15);
    expect(wonIds(state)).toHaveLength(8);
    expect(winnieState(state.winnie)).toBe("complete");
    expect(state.winnie).toMatchObject({
      totalAccumulatedSeconds: 52350,
      totalRunningSince: null,
      firstCompletedAt: iso(47),
    });
  });

  it("step 16, the last, is the sample again, started 56 s in, with the script at its start", () => {
    expect(EXAMPLE_SCRIPT).toHaveLength(16);
    expect(exampleRunAt(16)).toEqual(exampleRunSample(56_000));
  });

  it("counts its times from the start it is given", () => {
    expect(challenge(exampleRunAt(2, 100_000), "celeste").runningSince).toBe(iso(109));
  });
});

describe("playing the script", () => {
  it("plays the next step at the time given and says how long to wait for the one after", () => {
    const first = exampleRunStep(exampleRunSample(0), 3_000);

    expect(first.state).toEqual(exampleRunAt(1));
    expect(first.wait).toBe(6_000);
  });

  it("played step by step at the script's own times, it is the state of each step", () => {
    let state = exampleRunSample(0);
    let at = 3_000;
    for (let step = 1; step <= EXAMPLE_SCRIPT.length; step++) {
      const played = exampleRunStep(state, at);
      expect(played.state).toEqual(exampleRunAt(step));
      state = played.state;
      at += played.wait;
    }
  });

  it("goes on from a state the script did not make: a step that no longer applies changes nothing but the step", () => {
    // Celeste was Won by hand before the script starts it.
    const byHand = exampleRunAfter(exampleRunAt(1), { kind: "win", id: "celeste" }, 5_000);

    const played = exampleRunStep(byHand, 9_000);

    expect(played.state.winnie).toEqual(byHand.winnie);
    expect(played.state.step).toBe(2);
  });
});

describe("a change", () => {
  it("does not touch the state it is applied to", () => {
    const before = exampleRunSample(0);
    const copy = structuredClone(before);

    exampleRunAfter(before, { kind: "win", id: "elden-ring" }, 3_000);

    expect(before).toEqual(copy);
  });

  it("keeps the Total Timer running when a Won leaves another Challenge running", () => {
    const two = exampleRunAfter(exampleRunSample(0), { kind: "start", id: "celeste" }, 2_000);

    const state = exampleRunAfter(two, { kind: "win", id: "celeste" }, 5_000);

    expect(state.winnie).toMatchObject({
      totalAccumulatedSeconds: 52327,
      totalRunningSince: iso(0),
    });
  });

  it("changes nothing for a Challenge that is Won already, or that is not there", () => {
    const state = exampleRunSample(0);

    expect(exampleRunAfter(state, { kind: "start", id: "hades" }, 1_000)).toEqual(state);
    expect(exampleRunAfter(state, { kind: "win", id: "hades" }, 1_000)).toEqual(state);
    expect(exampleRunAfter(state, { kind: "count", id: "nobody", by: 1 }, 1_000)).toEqual(state);
  });
});

describe("the three parts read one state", () => {
  const steps = Array.from({ length: EXAMPLE_SCRIPT.length + 1 }, (_, step) => step);

  it.each(steps)("step %i: the Workspace card, the Overlay and the Shared View show the same Winnie", (step) => {
    const state = exampleRunAt(step);
    // Read 2 s after the step, so a running timer has moved.
    const now = Date.parse(state.winnie.totalRunningSince ?? iso(0)) + 2_000;

    const workspace = exampleWorkspaceCard(state);
    const overlay = exampleOverlayCard(state);
    const shared = exampleSharedView(state);
    const summary = sharedSummary(shared);

    // The same Challenges in the same order, each with the same state, count and time.
    const rowOf = (c: { id: string; status: string; count: number; accumulatedSeconds: number; runningSince: string | Date | null }) =>
      [
        c.id,
        c.status,
        c.count,
        elapsedSeconds(c, now),
      ];
    expect(overlay.challenges.map(rowOf)).toEqual(workspace.challenges.map(rowOf));
    expect(shared.challenges.map(rowOf)).toEqual(workspace.challenges.map(rowOf));

    // The same Winnie state, Won count and Total Timer.
    expect(summary.state).toBe(workspace.state);
    expect(winnieState(overlay)).toBe(workspace.state);
    expect(summary.won).toBe(workspace.won);
    expect(overlay.challenges.filter(c => c.status === "won")).toHaveLength(workspace.won);
    const total = elapsedSeconds(workspace.total, now);
    expect(elapsedSeconds({ accumulatedSeconds: shared.totalAccumulatedSeconds, runningSince: shared.totalRunningSince }, now)).toBe(total);
    expect(elapsedSeconds({ accumulatedSeconds: overlay.totalAccumulatedSeconds, runningSince: overlay.totalRunningSince }, now)).toBe(total);
    expect(overlay.name).toBe(workspace.name);
    expect(shared.name).toBe(workspace.name);
  });

  it("the Workspace card counts what its summary shows", () => {
    expect(exampleWorkspaceCard(exampleRunAt(0))).toMatchObject({
      state: "running",
      won: 3,
      challengeCount: 8,
      runningCount: 1,
    });
    expect(exampleWorkspaceCard(exampleRunAt(1))).toMatchObject({ state: "paused", won: 4, runningCount: 0 });
    expect(exampleWorkspaceCard(exampleRunAt(15))).toMatchObject({ state: "complete", won: 8, runningCount: 0 });
  });

  it("the Workspace card lists the Challenges in the Workspace's order: Pinned, open, Won", () => {
    expect(exampleWorkspaceCard(exampleRunAt(1)).challenges.map(c => c.id)).toEqual([
      "super-mario-64",
      "cuphead",
      "celeste",
      "dark-souls-3",
      "elden-ring",
      "hollow-knight",
      "hades",
      "tetris-effect",
    ]);
  });
});

describe("the address in the Shared View part", () => {
  it("is the site's address, /shared/ and a made-up UUID cut short with an ellipsis", () => {
    expect(exampleShareAddress()).toBe("winnies.christried.me/shared/4b1d7e52-9c3a…");
  });
});
