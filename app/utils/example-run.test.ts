import type { ExampleRunState } from "./example-run";
import { describe, expect, it } from "vitest";
import { elapsedSeconds } from "../../shared/utils/timer";
import { winnieState } from "../../shared/utils/winnie-state";
import { translatorFor } from "../../tests/support/translator";
import {
  EXAMPLE_SCRIPT,
  exampleDisclosureAfter,
  exampleOverlayCard,
  exampleRunAfter,
  exampleRunAt,
  exampleRunSample,
  exampleRunStep,
  exampleScreenshotOrder,
  exampleScreenshotsAt,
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

describe("a toggle pressed by hand (#463)", () => {
  it("pauses a running Challenge Timer, which banks its time, and with nothing running the Total Timer pauses", () => {
    const state = exampleRunAfter(exampleRunSample(0), { kind: "pause", id: "elden-ring" }, 2_000);

    expect(challenge(state, "elden-ring")).toMatchObject({ status: "active", accumulatedSeconds: 11566, runningSince: null });
    expect(state.winnie).toMatchObject({ totalAccumulatedSeconds: 52329, totalRunningSince: null });
    expect(winnieState(state.winnie)).toBe("paused");
  });

  it("starts a paused Challenge Timer again, and the Total Timer with it", () => {
    const paused = exampleRunAfter(exampleRunSample(0), { kind: "pause", id: "elden-ring" }, 2_000);

    const state = exampleRunAfter(paused, { kind: "start", id: "elden-ring" }, 5_000);

    expect(challenge(state, "elden-ring")).toMatchObject({
      accumulatedSeconds: 11566,
      runningSince: iso(5),
    });
    expect(state.winnie).toMatchObject({
      totalAccumulatedSeconds: 52329,
      totalRunningSince: iso(5),
    });
  });

  it("wins a Challenge with a Counter, which fills the Counter to its Target", () => {
    const state = exampleRunAfter(exampleRunSample(0), { kind: "win", id: "cuphead" }, 1_000);

    expect(challenge(state, "cuphead")).toMatchObject({ status: "won", count: 19 });
  });

  it("un-wins a Challenge: Open again with its time kept, its timer not restarted, its Counter one below the Target", () => {
    const state = exampleRunSample(0);

    expect(challenge(exampleRunAfter(state, { kind: "unwin", id: "hades" }, 1_000), "hades")).toMatchObject({
      status: "active",
      accumulatedSeconds: 3160,
      runningSince: null,
    });
    expect(challenge(exampleRunAfter(state, { kind: "unwin", id: "tetris-effect" }, 1_000), "tetris-effect")).toMatchObject({
      status: "active",
      count: 149,
    });
  });

  it("un-wins a Challenge that was Won with no time on it to not started", () => {
    const won = exampleRunAfter(exampleRunSample(0), { kind: "win", id: "celeste" }, 1_000);

    expect(challenge(exampleRunAfter(won, { kind: "unwin", id: "celeste" }, 2_000), "celeste").status).toBe("todo");
  });

  it("un-wins the last Won of a Complete Winnie, which is no longer Complete but keeps its first completion", () => {
    const complete = exampleRunAt(15);

    const state = exampleRunAfter(complete, { kind: "unwin", id: "dark-souls-3" }, 60_000);

    expect(winnieState(state.winnie)).toBe("paused");
    expect(state.winnie.firstCompletedAt).toBe(iso(47));
  });

  it("counts down a Won Challenge's Counter, which un-wins it by the Counter's rule", () => {
    const state = exampleRunAfter(exampleRunSample(0), { kind: "count", id: "tetris-effect", by: -1 }, 1_000);

    expect(challenge(state, "tetris-effect")).toMatchObject({ status: "todo", count: 149 });
  });

  it("pauses the Winnie: every running timer stops, and Start Winnie starts the same ones again", () => {
    const two = exampleRunAfter(exampleRunSample(0), { kind: "start", id: "celeste" }, 1_000);

    const paused = exampleRunAfter(two, { kind: "pause-winnie" }, 4_000);
    expect(paused.winnie.challenges.filter(c => c.runningSince)).toHaveLength(0);
    expect(challenge(paused, "elden-ring").accumulatedSeconds).toBe(11568);
    expect(challenge(paused, "celeste").accumulatedSeconds).toBe(3);
    expect(paused.winnie).toMatchObject({ totalAccumulatedSeconds: 52331, totalRunningSince: null });

    const started = exampleRunAfter(paused, { kind: "start-winnie" }, 10_000);
    expect(started.winnie.challenges.filter(c => c.runningSince).map(c => c.id)).toEqual(["elden-ring", "celeste"]);
    expect(started.winnie.totalRunningSince).toBe(iso(10));
    expect(winnieState(started.winnie)).toBe("running");
  });

  it("start Winnie with nothing to start again starts the first open Challenge in the Workspace's order", () => {
    // Elden Ring, Pinned, is Won at step 1: the first open one is then Super Mario 64.
    const state = exampleRunAfter(exampleRunAt(1), { kind: "start-winnie" }, 20_000);

    expect(state.winnie.challenges.filter(c => c.runningSince).map(c => c.id)).toEqual(["super-mario-64"]);
    expect(state.winnie.totalRunningSince).toBe(iso(20));
  });

  it("a Challenge started on its own forgets the Winnie's pause: Start Winnie later starts only what runs", () => {
    const paused = exampleRunAfter(exampleRunSample(0), { kind: "pause-winnie" }, 2_000);
    const one = exampleRunAfter(paused, { kind: "start", id: "cuphead" }, 3_000);
    const stopped = exampleRunAfter(one, { kind: "pause", id: "cuphead" }, 4_000);

    const state = exampleRunAfter(stopped, { kind: "start-winnie" }, 5_000);

    expect(state.winnie.challenges.filter(c => c.runningSince).map(c => c.id)).toEqual(["elden-ring"]);
  });

  it("a toggle pressed at any step leaves the script where it was, and the script plays on from the state it left", () => {
    for (let step = 0; step < EXAMPLE_SCRIPT.length; step++) {
      const before = exampleRunAt(step);
      const after = exampleRunAfter(before, { kind: "win", id: "dark-souls-3" }, 100_000);

      expect(after.step).toBe(before.step);
      expect(challenge(after, "dark-souls-3").status).toBe("won");
      expect(exampleRunStep(after, 101_000).state.step).toBe((step + 1) % EXAMPLE_SCRIPT.length);
    }
  });

  it("the reset after a hand's changes is the sample, with the script at its start", () => {
    const byHand = exampleRunAfter(exampleRunAt(4), { kind: "unwin", id: "elden-ring" }, 30_000);

    expect(exampleRunAfter(byHand, { kind: "reset" }, 40_000)).toEqual(exampleRunSample(40_000));
  });

  it("changes nothing where a toggle has nothing to do", () => {
    const state = exampleRunSample(0);

    expect(exampleRunAfter(state, { kind: "pause", id: "celeste" }, 1_000)).toEqual(state);
    expect(exampleRunAfter(state, { kind: "unwin", id: "celeste" }, 1_000)).toEqual(state);
    expect(exampleRunAfter(state, { kind: "start-winnie" }, 1_000)).toEqual(state);
    expect(exampleRunAfter(exampleRunAt(15), { kind: "start-winnie" }, 60_000)).toEqual(exampleRunAt(15));
    expect(exampleRunAfter(exampleRunAt(1), { kind: "pause-winnie" }, 5_000)).toEqual(exampleRunAt(1));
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
    const summary = sharedSummary(translatorFor("en"), shared);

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
    });
    expect(exampleWorkspaceCard(exampleRunAt(1))).toMatchObject({ state: "paused", won: 4 });
    expect(exampleWorkspaceCard(exampleRunAt(15))).toMatchObject({ state: "complete", won: 8 });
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

describe("the disclosure under the Workspace card", () => {
  it("opens the part whose button is pressed while nothing shows", () => {
    expect(exampleDisclosureAfter("closed", "overlay")).toBe("overlay");
    expect(exampleDisclosureAfter("closed", "shared")).toBe("shared");
  });

  it("swaps to the other part when its button is pressed", () => {
    expect(exampleDisclosureAfter("overlay", "shared")).toBe("shared");
    expect(exampleDisclosureAfter("shared", "overlay")).toBe("overlay");
  });

  it("closes when the button of the part on show is pressed", () => {
    expect(exampleDisclosureAfter("overlay", "overlay")).toBe("closed");
    expect(exampleDisclosureAfter("shared", "shared")).toBe("closed");
  });
});

describe("the screenshots behind the Overlay (#531)", () => {
  it("shows the first and preloads the second for the first 10 seconds", () => {
    expect(exampleScreenshotsAt(0, 7, false)).toEqual({ shown: 0, next: 1 });
    expect(exampleScreenshotsAt(9_999, 7, false)).toEqual({ shown: 0, next: 1 });
  });

  it("moves on every 10 seconds, the preloaded one becoming the shown one", () => {
    expect(exampleScreenshotsAt(10_000, 7, false)).toEqual({ shown: 1, next: 2 });
    expect(exampleScreenshotsAt(25_000, 7, false)).toEqual({ shown: 2, next: 3 });
    expect(exampleScreenshotsAt(59_999, 7, false)).toEqual({ shown: 5, next: 6 });
  });

  it("loops: the last one preloads the first, which comes back after it", () => {
    expect(exampleScreenshotsAt(60_000, 7, false)).toEqual({ shown: 6, next: 0 });
    expect(exampleScreenshotsAt(70_000, 7, false)).toEqual({ shown: 0, next: 1 });
    expect(exampleScreenshotsAt(145_000, 7, false)).toEqual({ shown: 0, next: 1 });
  });

  it("holds the first under reduced motion, with nothing preloaded, however long it runs", () => {
    expect(exampleScreenshotsAt(0, 7, true)).toEqual({ shown: 0, next: null });
    expect(exampleScreenshotsAt(35_000, 7, true)).toEqual({ shown: 0, next: null });
  });

  it("preloads nothing when there is only one", () => {
    expect(exampleScreenshotsAt(20_000, 1, false)).toEqual({ shown: 0, next: null });
  });

  it("shuffles the places of the pictures by the random function it is given", () => {
    // A random function that always answers 0 takes each pick from the front of what is left: the Fisher-Yates walk
    // from the end swaps every place with the first.
    expect(exampleScreenshotOrder(5, () => 0)).toEqual([1, 2, 3, 4, 0]);
    // One that always answers just under 1 keeps every place where it is.
    expect(exampleScreenshotOrder(5, () => 0.999_999)).toEqual([0, 1, 2, 3, 4]);
    // A fixed sequence pins one shuffled order.
    const answers = [0.5, 0.1, 0.9, 0.3, 0.7, 0.2];
    let call = 0;
    expect(exampleScreenshotOrder(7, () => answers[call++ % answers.length]!)).toEqual([6, 5, 2, 1, 4, 0, 3]);
  });

  it("puts every picture in the order once, whatever the random function says", () => {
    let seed = 7;
    const random = () => {
      seed = (seed * 16_807) % 2_147_483_647;
      return seed / 2_147_483_647;
    };
    for (let round = 0; round < 50; round++) {
      const order = exampleScreenshotOrder(7, random);
      expect([...order].sort((a, b) => a - b)).toEqual([0, 1, 2, 3, 4, 5, 6]);
    }
  });

  it("gives a count of 0 or 1 its only order", () => {
    expect(exampleScreenshotOrder(0, () => 0.5)).toEqual([]);
    expect(exampleScreenshotOrder(1, () => 0.5)).toEqual([0]);
  });
});
