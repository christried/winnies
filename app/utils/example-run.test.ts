import type { ExampleRunState } from "./example-run";
import { describe, expect, it } from "vitest";
import { elapsedSeconds } from "../../shared/utils/timer";
import { winnieState } from "../../shared/utils/winnie-state";
import {
  EXAMPLE_SCRIPT,
  exampleCelebrates,
  exampleDisclosureAfter,
  exampleFootageAt,
  exampleFootageOrder,
  exampleOverlayCard,
  exampleRunAfter,
  exampleRunAt,
  exampleRunSample,
  exampleRunStep,
  exampleSampleChallenge,
  exampleShareAddress,
  exampleSharedView,
  exampleWorkspaceCard,
} from "./example-run";
import { sharedSummary } from "./shared-view";

// The Landing's example run (#462, spec #456): a script, not a Winnie. Every expected value below is worked out by hand
// from the sample of real runs (spec #565, #576) and the script's own times.

const iso = (seconds: number) => new Date(seconds * 1000).toISOString();
const challenge = (state: ExampleRunState, id: string) => state.winnie.challenges.find(c => c.id === id)!;
const wonIds = (state: ExampleRunState) => state.winnie.challenges.filter(c => c.status === "won").map(c => c.id);

/**
 * A Complete Winnie: the sample with every open Challenge Won 1 s in.
 * @returns the state, first completed 1 s in
 */
function complete(): ExampleRunState {
  return [
    "overwatch",
    "fortnite",
    "trackmania-nations-forever",
    "dead-by-daylight",
    "pratfall",
  ]
    .reduce((state, id) => exampleRunAfter(state, { kind: "win", id }, 1_000), exampleRunSample(0));
}

describe("the sample", () => {
  it("is eight Challenges from real runs: three Won, Overwatch Pinned and running", () => {
    const { winnie, step } = exampleRunSample(0);

    expect(step).toBe(0);
    expect(winnie.name).toBe("Kitty vs. the world");
    expect(winnie.createdAt).toBe("2026-10-03T18:00:00.000Z");
    expect(winnie.challenges.map(c => [c.game, c.spec])).toEqual([
      ["Overwatch", "Quick Play Role Queue, two wins back to back"],
      ["Fortnite", "Ranked Duos"],
      ["Trackmania Nations Forever", "Beat 5 Fullspeed maps"],
      ["Dead by Daylight", "Escape with 3+ survivors"],
      ["Pratfall", "Beat Level 1 and 2"],
      ["Counter-Strike 2", "Win a Competitive match"],
      ["Brotato", "Win a run on Danger Nightmare (co-op mod)"],
      ["Teamfight Tactics", "Top 4 three times, then win a Normal game"],
    ]);
    expect(wonIds({ winnie, step })).toEqual(["counter-strike-2", "brotato", "teamfight-tactics"]);
    expect(winnie.challenges.filter(c => c.runningSince).map(c => c.id)).toEqual(["overwatch"]);
    expect(winnie.challenges.filter(c => c.pinned).map(c => c.id)).toEqual(["overwatch"]);
    expect(challenge({ winnie, step }, "overwatch")).toMatchObject({
      status: "active",
      accumulatedSeconds: 6139,
      runningSince: iso(0),
    });
    expect(challenge({ winnie, step }, "fortnite")).toMatchObject({
      status: "active",
      count: 1,
      target: 2,
      accumulatedSeconds: 8024,
    });
    expect(challenge({ winnie, step }, "trackmania-nations-forever")).toMatchObject({
      status: "active",
      count: 2,
      target: 5,
      accumulatedSeconds: 11112,
    });
    expect(challenge({ winnie, step }, "dead-by-daylight")).toMatchObject({ status: "active", target: 0, accumulatedSeconds: 15696 });
    expect(challenge({ winnie, step }, "pratfall")).toMatchObject({ status: "todo", accumulatedSeconds: 0 });
    for (const id of ["counter-strike-2", "brotato", "teamfight-tactics"])
      expect(challenge({ winnie, step }, id).accumulatedSeconds).toBeGreaterThan(0);
    expect(winnie).toMatchObject({
      totalAccumulatedSeconds: 74980,
      totalRunningSince: iso(0),
      firstCompletedAt: null,
    });
    expect(winnieState(winnie)).toBe("running");
  });

  it("starts its running timers at the time it is asked for", () => {
    const { winnie } = exampleRunSample(90_000);

    expect(winnie.totalRunningSince).toBe(iso(90));
    expect(challenge({ winnie, step: 0 }, "overwatch").runningSince).toBe(iso(90));
  });

  it("gives one of its Challenges by id, as the sample holds it", () => {
    expect(exampleSampleChallenge("fortnite")).toMatchObject({
      game: "Fortnite",
      spec: "Ranked Duos",
      count: 1,
      target: 2,
      accumulatedSeconds: 8024,
      status: "active",
    });
    expect(exampleSampleChallenge("overwatch")).toMatchObject({
      game: "Overwatch",
      accumulatedSeconds: 6139,
      pinned: true,
    });
  });

  it("has no Challenge of an id it does not hold", () => {
    expect(() => exampleSampleChallenge("minecraft")).toThrow();
  });
});

describe("each step's state", () => {
  it("step 0 is the sample", () => {
    expect(exampleRunAt(0)).toEqual(exampleRunSample(0));
  });

  it("step 1: Overwatch, Pinned and running, is Won 3 s in, which stops the Total Timer", () => {
    const state = exampleRunAt(1);

    expect(challenge(state, "overwatch")).toMatchObject({ status: "won", accumulatedSeconds: 6142, runningSince: null });
    expect(state.winnie).toMatchObject({ totalAccumulatedSeconds: 74983, totalRunningSince: null });
    expect(winnieState(state.winnie)).toBe("paused");
    expect(state.step).toBe(1);
  });

  it("steps 2 and 3: Pratfall starts 6 s after the Won, with the Total Timer, and is Won after 4 s", () => {
    const started = exampleRunAt(2);
    expect(challenge(started, "pratfall")).toMatchObject({
      status: "active",
      runningSince: iso(9),
    });
    expect(started.winnie).toMatchObject({
      totalAccumulatedSeconds: 74983,
      totalRunningSince: iso(9),
    });
    expect(winnieState(started.winnie)).toBe("running");

    const state = exampleRunAt(3);
    expect(challenge(state, "pratfall")).toMatchObject({ status: "won", accumulatedSeconds: 4, runningSince: null });
    expect(state.winnie).toMatchObject({ totalAccumulatedSeconds: 74987, totalRunningSince: null });
  });

  it("step 4: Fortnite starts 6 s after that, and the Total Timer with it", () => {
    const state = exampleRunAt(4);

    expect(challenge(state, "fortnite")).toMatchObject({
      status: "active",
      count: 1,
      accumulatedSeconds: 8024,
      runningSince: iso(19),
    });
    expect(state.winnie).toMatchObject({
      totalAccumulatedSeconds: 74987,
      totalRunningSince: iso(19),
    });
  });

  it("step 5: Fortnite's Counter reaches 2 of 2 after 3 s, which wins it", () => {
    const state = exampleRunAt(5);

    expect(challenge(state, "fortnite")).toMatchObject({
      status: "won",
      count: 2,
      accumulatedSeconds: 8027,
      runningSince: null,
    });
    expect(state.winnie).toMatchObject({ totalAccumulatedSeconds: 74990, totalRunningSince: null });
  });

  it("steps 6 to 9: Trackmania Nations Forever starts and its Counter climbs 3, 4 to 5, which wins it", () => {
    expect(challenge(exampleRunAt(6), "trackmania-nations-forever")).toMatchObject({
      count: 2,
      runningSince: iso(28),
    });
    expect([7, 8, 9].map(step => challenge(exampleRunAt(step), "trackmania-nations-forever").count)).toEqual([3, 4, 5]);
    expect(challenge(exampleRunAt(8), "trackmania-nations-forever").status).toBe("active");
    expect(challenge(exampleRunAt(9), "trackmania-nations-forever")).toMatchObject({ status: "won", accumulatedSeconds: 11117, runningSince: null });
  });

  it("steps 10 and 11: Dead by Daylight starts and is Won after 4 s, the last open one, so the Winnie is Complete", () => {
    expect(challenge(exampleRunAt(10), "dead-by-daylight").runningSince).toBe(iso(39));
    expect(winnieState(exampleRunAt(10).winnie)).toBe("running");

    const state = exampleRunAt(11);
    expect(challenge(state, "dead-by-daylight")).toMatchObject({ status: "won", accumulatedSeconds: 15700, runningSince: null });
    expect(wonIds(state)).toHaveLength(8);
    expect(winnieState(state.winnie)).toBe("complete");
    expect(state.winnie).toMatchObject({
      totalAccumulatedSeconds: 74999,
      totalRunningSince: null,
      firstCompletedAt: iso(43),
    });
  });

  it("no step before the last Won is Complete", () => {
    for (let step = 0; step < 11; step++)
      expect(exampleRunAt(step).winnie.firstCompletedAt).toBeNull();
  });

  it("step 12, the last, is the sample again, started 52 s in, 9 s after the Complete, with the script at its start", () => {
    expect(EXAMPLE_SCRIPT).toHaveLength(12);
    expect(exampleRunAt(12)).toEqual(exampleRunSample(52_000));
  });

  it("counts its times from the start it is given", () => {
    expect(challenge(exampleRunAt(2, 100_000), "pratfall").runningSince).toBe(iso(109));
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
    // Pratfall was Won by hand before the script starts it.
    const byHand = exampleRunAfter(exampleRunAt(1), { kind: "win", id: "pratfall" }, 5_000);

    const played = exampleRunStep(byHand, 9_000);

    expect(played.state.winnie).toEqual(byHand.winnie);
    expect(played.state.step).toBe(2);
  });
});

describe("a change", () => {
  it("does not touch the state it is applied to", () => {
    const before = exampleRunSample(0);
    const copy = structuredClone(before);

    exampleRunAfter(before, { kind: "win", id: "overwatch" }, 3_000);

    expect(before).toEqual(copy);
  });

  it("keeps the Total Timer running when a Won leaves another Challenge running", () => {
    const two = exampleRunAfter(exampleRunSample(0), { kind: "start", id: "pratfall" }, 2_000);

    const state = exampleRunAfter(two, { kind: "win", id: "pratfall" }, 5_000);

    expect(state.winnie).toMatchObject({
      totalAccumulatedSeconds: 74980,
      totalRunningSince: iso(0),
    });
  });

  it("stops the Total Timer when a Won leaves nothing running", () => {
    const state = exampleRunAfter(exampleRunSample(0), { kind: "win", id: "overwatch" }, 3_000);

    expect(challenge(state, "overwatch")).toMatchObject({ status: "won", accumulatedSeconds: 6142, runningSince: null });
    expect(state.winnie).toMatchObject({ totalAccumulatedSeconds: 74983, totalRunningSince: null });
    expect(winnieState(state.winnie)).toBe("paused");
  });

  it("changes nothing for a Challenge that is Won already, or that is not there", () => {
    const state = exampleRunSample(0);

    expect(exampleRunAfter(state, { kind: "start", id: "counter-strike-2" }, 1_000)).toEqual(state);
    expect(exampleRunAfter(state, { kind: "win", id: "counter-strike-2" }, 1_000)).toEqual(state);
    expect(exampleRunAfter(state, { kind: "count", id: "nobody", by: 1 }, 1_000)).toEqual(state);
  });
});

describe("a toggle pressed by hand (#463)", () => {
  it("pauses a running Challenge Timer, which banks its time, and with nothing running the Total Timer pauses", () => {
    const state = exampleRunAfter(exampleRunSample(0), { kind: "pause", id: "overwatch" }, 2_000);

    expect(challenge(state, "overwatch")).toMatchObject({ status: "active", accumulatedSeconds: 6141, runningSince: null });
    expect(state.winnie).toMatchObject({ totalAccumulatedSeconds: 74982, totalRunningSince: null });
    expect(winnieState(state.winnie)).toBe("paused");
  });

  it("starts a paused Challenge Timer again, and the Total Timer with it", () => {
    const paused = exampleRunAfter(exampleRunSample(0), { kind: "pause", id: "overwatch" }, 2_000);

    const state = exampleRunAfter(paused, { kind: "start", id: "overwatch" }, 5_000);

    expect(challenge(state, "overwatch")).toMatchObject({
      accumulatedSeconds: 6141,
      runningSince: iso(5),
    });
    expect(state.winnie).toMatchObject({
      totalAccumulatedSeconds: 74982,
      totalRunningSince: iso(5),
    });
  });

  it("wins a Challenge with a Counter, which fills the Counter to its Target", () => {
    const state = exampleRunAfter(exampleRunSample(0), { kind: "win", id: "trackmania-nations-forever" }, 1_000);

    expect(challenge(state, "trackmania-nations-forever")).toMatchObject({ status: "won", count: 5 });
  });

  it("un-wins a Challenge: Open again with its time kept, its timer not restarted, its Counter one below the Target", () => {
    expect(challenge(exampleRunAfter(exampleRunSample(0), { kind: "unwin", id: "counter-strike-2" }, 1_000), "counter-strike-2")).toMatchObject({
      status: "active",
      accumulatedSeconds: 6667,
      runningSince: null,
    });
    expect(challenge(exampleRunAfter(exampleRunAt(5), { kind: "unwin", id: "fortnite" }, 30_000), "fortnite")).toMatchObject({
      status: "active",
      count: 1,
      runningSince: null,
    });
  });

  it("un-wins a Challenge that was Won with no time on it to not started", () => {
    const won = exampleRunAfter(exampleRunSample(0), { kind: "win", id: "pratfall" }, 1_000);

    expect(challenge(exampleRunAfter(won, { kind: "unwin", id: "pratfall" }, 2_000), "pratfall").status).toBe("todo");
  });

  it("un-wins the last Won of a Complete Winnie, which is no longer Complete but keeps its first completion", () => {
    expect(winnieState(complete().winnie)).toBe("complete");
    expect(complete().winnie.firstCompletedAt).toBe(iso(1));

    const state = exampleRunAfter(complete(), { kind: "unwin", id: "dead-by-daylight" }, 60_000);

    expect(winnieState(state.winnie)).toBe("paused");
    expect(state.winnie.firstCompletedAt).toBe(iso(1));
  });

  it("counts down a Won Challenge's Counter, which un-wins it by the Counter's rule", () => {
    const state = exampleRunAfter(exampleRunAt(5), { kind: "count", id: "fortnite", by: -1 }, 30_000);

    expect(challenge(state, "fortnite")).toMatchObject({ status: "todo", count: 1 });
  });

  it("pauses the Winnie: every running timer stops, and Start Winnie starts the same ones again", () => {
    const two = exampleRunAfter(exampleRunSample(0), { kind: "start", id: "pratfall" }, 1_000);

    const paused = exampleRunAfter(two, { kind: "pause-winnie" }, 4_000);
    expect(paused.winnie.challenges.filter(c => c.runningSince)).toHaveLength(0);
    expect(challenge(paused, "overwatch").accumulatedSeconds).toBe(6143);
    expect(challenge(paused, "pratfall").accumulatedSeconds).toBe(3);
    expect(paused.winnie).toMatchObject({ totalAccumulatedSeconds: 74984, totalRunningSince: null });

    const started = exampleRunAfter(paused, { kind: "start-winnie" }, 10_000);
    expect(started.winnie.challenges.filter(c => c.runningSince).map(c => c.id)).toEqual(["overwatch", "pratfall"]);
    expect(started.winnie.totalRunningSince).toBe(iso(10));
    expect(winnieState(started.winnie)).toBe("running");
  });

  it("start Winnie with nothing to start again starts the first open Challenge in the Workspace's order", () => {
    // Overwatch, Pinned, is Won by hand: the first open one is then Fortnite.
    const wonOverwatch = exampleRunAfter(exampleRunSample(0), { kind: "win", id: "overwatch" }, 2_000);

    const state = exampleRunAfter(wonOverwatch, { kind: "start-winnie" }, 20_000);

    expect(state.winnie.challenges.filter(c => c.runningSince).map(c => c.id)).toEqual(["fortnite"]);
    expect(state.winnie.totalRunningSince).toBe(iso(20));
  });

  it("a Challenge started on its own forgets the Winnie's pause: Start Winnie later starts only what runs", () => {
    const paused = exampleRunAfter(exampleRunSample(0), { kind: "pause-winnie" }, 2_000);
    const one = exampleRunAfter(paused, { kind: "start", id: "trackmania-nations-forever" }, 3_000);
    const stopped = exampleRunAfter(one, { kind: "pause", id: "trackmania-nations-forever" }, 4_000);

    const state = exampleRunAfter(stopped, { kind: "start-winnie" }, 5_000);

    expect(state.winnie.challenges.filter(c => c.runningSince).map(c => c.id)).toEqual(["overwatch"]);
  });

  it("a toggle pressed at any step leaves the script where it was, and the script plays on from the state it left", () => {
    for (let step = 0; step < EXAMPLE_SCRIPT.length; step++) {
      const before = exampleRunAt(step);
      const after = exampleRunAfter(before, { kind: "win", id: "dead-by-daylight" }, 100_000);

      expect(after.step).toBe(before.step);
      expect(challenge(after, "dead-by-daylight").status).toBe("won");
      expect(exampleRunStep(after, 101_000).state.step).toBe((step + 1) % EXAMPLE_SCRIPT.length);
    }
  });

  it("the reset after a hand's changes is the sample, with the script at its start", () => {
    const byHand = exampleRunAfter(exampleRunAt(4), { kind: "unwin", id: "counter-strike-2" }, 30_000);

    expect(exampleRunAfter(byHand, { kind: "reset" }, 40_000)).toEqual(exampleRunSample(40_000));
  });

  it("changes nothing where a toggle has nothing to do", () => {
    const state = exampleRunSample(0);
    const paused = exampleRunAfter(state, { kind: "pause", id: "overwatch" }, 2_000);

    expect(exampleRunAfter(state, { kind: "pause", id: "pratfall" }, 1_000)).toEqual(state);
    expect(exampleRunAfter(state, { kind: "unwin", id: "pratfall" }, 1_000)).toEqual(state);
    expect(exampleRunAfter(state, { kind: "start-winnie" }, 1_000)).toEqual(state);
    expect(exampleRunAfter(complete(), { kind: "start-winnie" }, 60_000)).toEqual(complete());
    expect(exampleRunAfter(paused, { kind: "pause-winnie" }, 5_000)).toEqual(paused);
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
    });
    expect(exampleWorkspaceCard(exampleRunAt(1))).toMatchObject({ state: "paused", won: 4 });
    expect(exampleWorkspaceCard(exampleRunAt(2))).toMatchObject({ state: "running", won: 4 });
    expect(exampleWorkspaceCard(exampleRunAt(10))).toMatchObject({ state: "running", won: 7 });
    expect(exampleWorkspaceCard(exampleRunAt(11))).toMatchObject({ state: "complete", won: 8 });
    expect(exampleWorkspaceCard(complete()).state).toBe("complete");
  });

  it("the Workspace card lists the Challenges in the Workspace's order: Pinned, open, Won", () => {
    // Step 5: Overwatch, Pratfall and Fortnite Won; a Won Pinned Challenge is in the Won Group.
    expect(exampleWorkspaceCard(exampleRunAt(5)).challenges.map(c => c.id)).toEqual([
      "trackmania-nations-forever",
      "dead-by-daylight",
      "overwatch",
      "fortnite",
      "pratfall",
      "counter-strike-2",
      "brotato",
      "teamfight-tactics",
    ]);
  });
});

describe("the celebration of a Complete (#608)", () => {
  /**
   * Plays the script from the sample for `rounds` whole rounds and notes each step after which the Complete is celebrated.
   * @param rounds how many times the script plays through
   * @returns the step numbers, counted from 1 across the rounds, that celebrate
   */
  function celebratedSteps(rounds: number): number[] {
    const steps: number[] = [];
    let state = exampleRunSample(0);
    let at = 3_000;
    for (let step = 1; step <= rounds * EXAMPLE_SCRIPT.length; step++) {
      const played = exampleRunStep(state, at);
      if (exampleCelebrates(state, played.state))
        steps.push(step);
      state = played.state;
      at += played.wait;
    }
    return steps;
  }

  it("plays once per round of the script, at the Won that makes the Winnie Complete", () => {
    // Dead by Daylight's Won is the script's last Won, and the step before the reset.
    const lastWon = EXAMPLE_SCRIPT.findIndex(step => step.change.kind === "win" && step.change.id === "dead-by-daylight") + 1;

    expect(celebratedSteps(3)).toEqual([
      lastWon,
      lastWon + EXAMPLE_SCRIPT.length,
      lastWon + 2 * EXAMPLE_SCRIPT.length,
    ]);
  });

  it("plays after a visitor's own last Won, in every round", () => {
    const byHand = (state: ExampleRunState, at: number) => [
      "overwatch",
      "fortnite",
      "trackmania-nations-forever",
      "dead-by-daylight",
      "pratfall",
    ].reduce<{ state: ExampleRunState; celebrated: number }>((run, id) => {
      const after = exampleRunAfter(run.state, { kind: "win", id }, at);
      return { state: after, celebrated: run.celebrated + Number(exampleCelebrates(run.state, after)) };
    }, { state, celebrated: 0 });

    const first = byHand(exampleRunSample(0), 1_000);
    expect(first.celebrated).toBe(1);
    expect(exampleCelebrates(exampleRunSample(0), first.state)).toBe(true);

    // Replay demo, or the script's own reset: the sample again, and the next round's last Won celebrates again.
    const reset = exampleRunAfter(first.state, { kind: "reset" }, 60_000);
    expect(exampleCelebrates(first.state, reset)).toBe(false);
    expect(byHand(reset, 61_000).celebrated).toBe(1);
  });

  it("plays only once in a round: a Won un-won and Won again is no second first Complete", () => {
    const done = complete();
    const undone = exampleRunAfter(done, { kind: "unwin", id: "pratfall" }, 2_000);
    const again = exampleRunAfter(undone, { kind: "win", id: "pratfall" }, 3_000);

    expect(exampleCelebrates(done, undone)).toBe(false);
    expect(exampleCelebrates(undone, again)).toBe(false);
  });

  it("does not play for a change that leaves the Winnie short of Complete, or for none", () => {
    const sample = exampleRunSample(0);
    const won = exampleRunAfter(sample, { kind: "win", id: "overwatch" }, 3_000);

    expect(exampleCelebrates(sample, won)).toBe(false);
    expect(exampleCelebrates(won, won)).toBe(false);
    expect(exampleCelebrates(complete(), complete())).toBe(false);
  });
});

describe("the address in the Shared View part", () => {
  it("is the site's address and the sample Winnie's Share Link, with a made-up code", () => {
    expect(exampleShareAddress()).toBe("winnies.christried.me/s/kitty-vs-the-world-x7k2qp");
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

describe("the game footage behind the Overlay (#577)", () => {
  // Three clips of 7.3 s, 4.6 s and 8 s, in the order they show: one round is 19.9 s.
  const DURATIONS = [7_300, 4_600, 8_000];

  it("plays the first for its own length, with the second loaded ahead", () => {
    expect(exampleFootageAt(0, DURATIONS, false)).toEqual({ shown: 0, next: 1 });
    expect(exampleFootageAt(7_299, DURATIONS, false)).toEqual({ shown: 0, next: 1 });
  });

  it("fades the next one in when the one before has played through, each after its own length", () => {
    expect(exampleFootageAt(7_300, DURATIONS, false)).toEqual({ shown: 1, next: 2 });
    expect(exampleFootageAt(11_899, DURATIONS, false)).toEqual({ shown: 1, next: 2 });
    expect(exampleFootageAt(11_900, DURATIONS, false)).toEqual({ shown: 2, next: 0 });
    expect(exampleFootageAt(19_899, DURATIONS, false)).toEqual({ shown: 2, next: 0 });
  });

  it("loops: after the last, the first fades in again, and every round keeps the same times", () => {
    expect(exampleFootageAt(19_900, DURATIONS, false)).toEqual({ shown: 0, next: 1 });
    expect(exampleFootageAt(27_200, DURATIONS, false)).toEqual({ shown: 1, next: 2 });
    expect(exampleFootageAt(3 * 19_900 + 12_000, DURATIONS, false)).toEqual({ shown: 2, next: 0 });
  });

  it("follows other lengths too: seven clips of 5 to 8 seconds", () => {
    const seven = [
      6_233,
      4_633,
      7_300,
      8_033,
      7_900,
      6_567,
      6_100,
    ];
    expect(exampleFootageAt(6_232, seven, false)).toEqual({ shown: 0, next: 1 });
    expect(exampleFootageAt(10_866, seven, false)).toEqual({ shown: 2, next: 3 });
    expect(exampleFootageAt(46_765, seven, false)).toEqual({ shown: 6, next: 0 });
    expect(exampleFootageAt(46_766, seven, false)).toEqual({ shown: 0, next: 1 });
  });

  it("holds the first, with nothing loaded ahead, however long it runs", () => {
    expect(exampleFootageAt(0, DURATIONS, true)).toEqual({ shown: 0, next: null });
    expect(exampleFootageAt(35_000, DURATIONS, true)).toEqual({ shown: 0, next: null });
  });

  it("loads nothing ahead when there is only one", () => {
    expect(exampleFootageAt(20_000, [7_300], false)).toEqual({ shown: 0, next: null });
  });

  it("shuffles the places of the clips by the random function it is given", () => {
    // A random function that always answers 0 takes each pick from the front of what is left: the Fisher-Yates walk
    // from the end swaps every place with the first.
    expect(exampleFootageOrder(5, () => 0)).toEqual([1, 2, 3, 4, 0]);
    // One that always answers just under 1 keeps every place where it is.
    expect(exampleFootageOrder(5, () => 0.999_999)).toEqual([0, 1, 2, 3, 4]);
    // A fixed sequence pins one shuffled order.
    const answers = [0.5, 0.1, 0.9, 0.3, 0.7, 0.2];
    let call = 0;
    expect(exampleFootageOrder(7, () => answers[call++ % answers.length]!)).toEqual([6, 5, 2, 1, 4, 0, 3]);
  });

  it("puts every clip in the order once, whatever the random function says", () => {
    let seed = 7;
    const random = () => {
      seed = (seed * 16_807) % 2_147_483_647;
      return seed / 2_147_483_647;
    };
    for (let round = 0; round < 50; round++) {
      const order = exampleFootageOrder(7, random);
      expect([...order].sort((a, b) => a - b)).toEqual([0, 1, 2, 3, 4, 5, 6]);
    }
  });

  it("gives a count of 0 or 1 its only order", () => {
    expect(exampleFootageOrder(0, () => 0.5)).toEqual([]);
    expect(exampleFootageOrder(1, () => 0.5)).toEqual([0]);
  });
});
