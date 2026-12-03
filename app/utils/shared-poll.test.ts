import type { PollEvent, PollSnapshots, PollState, PollStep } from "./shared-poll";
import { describe, expect, it } from "vitest";
import { pollAfter, pollStart, snapshotsAfter } from "./shared-poll";

const AT = Date.parse("2026-03-01T12:00:00Z");

const ASK = { kind: "poll", timeoutMs: 5000 };
const NOTHING = { kind: "rest" };
const wait = (ms: number) => ({ kind: "wait", ms });

/**
 * The step after a row of events, from a page that has just loaded.
 * @param events what happens, in order
 * @returns the last event's step
 */
function after(...events: PollEvent[]): PollStep {
  return from(pollStart(AT), ...events);
}

/**
 * The step after a row of events, from a given state.
 * @param state the state to start from
 * @param events what happens, in order
 * @returns the last event's step
 */
function from(state: PollState, ...events: PollEvent[]): PollStep {
  let step: PollStep = {
    state,
    action: { kind: "rest" },
  };
  for (const event of events)
    step = pollAfter(step.state, event);
  return step;
}

const MOUNTED: PollEvent = { kind: "mounted", hidden: false };
const TIMER: PollEvent = { kind: "timer" };
const FAILURE: PollEvent = { kind: "failure" };
const answer = (at: number): PollEvent => ({ kind: "answer", at });

/** A poll that was asked and failed. */
const FAILED_POLL = [TIMER, FAILURE];
/** Up to Reconnecting: the first failure, the silent retry, the second failure. */
const TO_RECONNECTING = [
  MOUNTED,
  ...FAILED_POLL,
  ...FAILED_POLL,
];

describe("the interval", () => {
  it("starts live, with the page's own load as the last good answer", () => {
    expect(pollStart(AT)).toMatchObject({ connection: "live", lastGoodAt: AT, backLiveAt: null });
  });

  it("waits 5 s after the page mounted before the first poll", () => {
    expect(after(MOUNTED).action).toEqual(wait(5000));
  });

  it("polls when the wait is over", () => {
    expect(after(MOUNTED, TIMER).action).toEqual(ASK);
  });

  it("waits 5 s again after a good answer and remembers when it came", () => {
    const step = after(MOUNTED, TIMER, answer(AT + 5100));

    expect(step.action).toEqual(wait(5000));
    expect(step.state).toMatchObject({ connection: "live", lastGoodAt: AT + 5100 });
  });

  it("goes on the same way poll after poll, whatever the answers hold", () => {
    const step = after(MOUNTED, TIMER, answer(AT + 5000), TIMER, answer(AT + 10000), TIMER);

    expect(step.action).toEqual(ASK);
  });
});

describe("a failure", () => {
  it("is retried after 2 s the first time, and the page stays live", () => {
    const step = after(MOUNTED, ...FAILED_POLL);

    expect(step.action).toEqual(wait(2000));
    expect(step.state).toMatchObject({ connection: "live", lastGoodAt: AT });
  });

  it("is Reconnecting the second time in a row, with a retry after 5 s", () => {
    const step = after(...TO_RECONNECTING);

    expect(step.action).toEqual(wait(5000));
    expect(step.state).toMatchObject({ connection: "reconnecting", lastGoodAt: AT });
  });

  it("slows the retries down to 10, 20 and then 30 s, and stays at 30 s", () => {
    let step = after(...TO_RECONNECTING);
    const waits: unknown[] = [];
    for (let retry = 0; retry < 5; retry++) {
      step = from(step.state, ...FAILED_POLL);
      waits.push(step.action);
    }

    expect(waits).toEqual([
      wait(10000),
      wait(20000),
      wait(30000),
      wait(30000),
      wait(30000),
    ]);
    expect(step.state.connection).toBe("reconnecting");
  });

  it("counts a poll with no answer within 5 s as one", () => {
    const once = after(MOUNTED, TIMER, { kind: "timeout" });
    const twice = from(once.state, TIMER, { kind: "timeout" });

    expect(once.action).toEqual(wait(2000));
    expect(once.state.connection).toBe("live");
    expect(twice.action).toEqual(wait(5000));
    expect(twice.state.connection).toBe("reconnecting");
  });

  it("is forgotten by a good answer: the next one is a first failure again", () => {
    const step = after(MOUNTED, ...FAILED_POLL, TIMER, answer(AT + 7000), ...FAILED_POLL);

    expect(step.action).toEqual(wait(2000));
    expect(step.state.connection).toBe("live");
  });
});

describe("back live", () => {
  it("is the first good answer after Reconnecting, and the polls go back to 5 s", () => {
    const step = after(...TO_RECONNECTING, TIMER, answer(AT + 12000));

    expect(step.action).toEqual(wait(5000));
    expect(step.state).toMatchObject({ connection: "live", lastGoodAt: AT + 12000, backLiveAt: AT + 12000 });
  });

  it("is not a good answer after one silent retry", () => {
    const step = after(MOUNTED, ...FAILED_POLL, TIMER, answer(AT + 7000));

    expect(step.state.backLiveAt).toBeNull();
  });

  it("keeps its time through the good answers that follow", () => {
    const step = after(...TO_RECONNECTING, TIMER, answer(AT + 12000), TIMER, answer(AT + 17000));

    expect(step.state).toMatchObject({ lastGoodAt: AT + 17000, backLiveAt: AT + 12000 });
  });

  it("starts the backoff over for the next outage", () => {
    const step = after(...TO_RECONNECTING, ...FAILED_POLL, TIMER, answer(AT + 30000), ...FAILED_POLL, ...FAILED_POLL);

    expect(step.action).toEqual(wait(5000));
  });
});

describe("the snapshots", () => {
  /**
   * The poll and its snapshots after a row of events, from a page that loaded with `loaded`: each event goes to the
   * rules and to the snapshots, as the composable sends them.
   * @param loaded the page's first snapshot
   * @param events what happens, in order; a good answer carries its snapshot
   * @returns the poll's state and the snapshots after the last event
   */
  function through(loaded: string, ...events: (PollEvent | { kind: "answer"; at: number; data: string })[]) {
    let state = pollStart(AT);
    let snapshots: PollSnapshots<string> = { snapshot: loaded, previous: undefined };
    for (const event of events) {
      state = pollAfter(state, event).state;
      snapshots = snapshotsAfter(snapshots, event);
    }
    return { state, snapshots };
  }

  const good = (at: number, data: string) => ({ kind: "answer" as const, at, data });

  it("has no previous snapshot before the first good answer", () => {
    expect(through("loaded", MOUNTED).snapshots).toEqual({ snapshot: "loaded", previous: undefined });
  });

  it("hands out the snapshot before the last good answer beside it", () => {
    const { snapshots } = through("loaded", MOUNTED, TIMER, good(AT + 5000, "first"), TIMER, good(AT + 10000, "second"));

    expect(snapshots).toEqual({ snapshot: "second", previous: "first" });
  });

  it("keeps both through a failure", () => {
    const { snapshots } = through("loaded", MOUNTED, TIMER, good(AT + 5000, "first"), ...FAILED_POLL);

    expect(snapshots).toEqual({ snapshot: "first", previous: "loaded" });
  });

  it("hands out the last good snapshot before the outage after Back live", () => {
    const { state, snapshots } = through(
      "loaded",
      MOUNTED,
      TIMER,
      good(AT + 5000, "before the outage"),
      ...FAILED_POLL,
      ...FAILED_POLL,
      TIMER,
      { kind: "timeout" },
      TIMER,
      good(AT + 40000, "back"),
    );

    expect(state.backLiveAt).toBe(AT + 40000);
    expect(snapshots).toEqual({ snapshot: "back", previous: "before the outage" });
  });
});

describe("retry now", () => {
  const RETRY: PollEvent = { kind: "retry-now" };

  it("polls at once", () => {
    expect(after(...TO_RECONNECTING, RETRY).action).toEqual(ASK);
  });

  it("resets the backoff: a retry that fails waits 5 s again", () => {
    const slowed = after(...TO_RECONNECTING, ...FAILED_POLL, ...FAILED_POLL);
    const step = from(slowed.state, RETRY, FAILURE);

    expect(slowed.action).toEqual(wait(20000));
    expect(step.action).toEqual(wait(5000));
    expect(step.state.connection).toBe("reconnecting");
    expect(from(step.state, ...FAILED_POLL).action).toEqual(wait(10000));
  });

  it("does not ask twice while a poll is on its way, and still resets the backoff", () => {
    const slowed = after(...TO_RECONNECTING, ...FAILED_POLL, ...FAILED_POLL, TIMER);
    const step = from(slowed.state, RETRY);

    expect(step.action).toEqual(NOTHING);
    expect(from(step.state, FAILURE).action).toEqual(wait(5000));
  });
});

describe("a hidden tab", () => {
  const HIDDEN: PollEvent = { kind: "hidden" };
  const VISIBLE: PollEvent = { kind: "visible" };

  it("stops the polls", () => {
    expect(after(MOUNTED, HIDDEN).action).toEqual(NOTHING);
  });

  it("does not poll when it mounts hidden", () => {
    expect(after({ kind: "mounted", hidden: true }).action).toEqual(NOTHING);
  });

  it("polls at once on return", () => {
    expect(after(MOUNTED, HIDDEN, VISIBLE).action).toEqual(ASK);
    expect(after({ kind: "mounted", hidden: true }, VISIBLE).action).toEqual(ASK);
  });

  it("takes the answer of a poll that was on its way, and plans no next one", () => {
    const step = after(MOUNTED, TIMER, HIDDEN, answer(AT + 5200));

    expect(step.action).toEqual(NOTHING);
    expect(step.state.lastGoodAt).toBe(AT + 5200);
  });

  it("plans no retry for a poll that failed while hidden, and polls on return", () => {
    const step = after(MOUNTED, TIMER, HIDDEN, FAILURE);

    expect(step.action).toEqual(NOTHING);
    expect(from(step.state, VISIBLE).action).toEqual(ASK);
  });

  it("does not ask twice on return while a poll is on its way", () => {
    const step = after(MOUNTED, TIMER, HIDDEN, VISIBLE);

    expect(step.action).toEqual(NOTHING);
    expect(from(step.state, answer(AT + 5200)).action).toEqual(wait(5000));
  });

  it("does not poll when the browser reports online", () => {
    expect(after(MOUNTED, HIDDEN, { kind: "online" }).action).toEqual(NOTHING);
  });
});

// The freshness line holds while the tab catches up (#437): from the moment it is hidden until the poll it asks on
// return answers or fails.
describe("catching up on a hidden tab", () => {
  const HIDDEN: PollEvent = { kind: "hidden" };
  const VISIBLE: PollEvent = { kind: "visible" };

  it("is not catching up on a visible page", () => {
    expect(after(MOUNTED).state.catchingUp).toBe(false);
    expect(after(MOUNTED, TIMER, answer(AT + 5000)).state.catchingUp).toBe(false);
  });

  it("catches up from the moment the tab is hidden until the catch-up poll answers", () => {
    expect(after(MOUNTED, HIDDEN).state.catchingUp).toBe(true);
    expect(after(MOUNTED, HIDDEN, VISIBLE).state.catchingUp).toBe(true);
    expect(after(MOUNTED, HIDDEN, VISIBLE, answer(AT + 60000)).state.catchingUp).toBe(false);
  });

  it("stops catching up when the catch-up poll fails or times out", () => {
    expect(after(MOUNTED, HIDDEN, VISIBLE, FAILURE).state.catchingUp).toBe(false);
    expect(after(MOUNTED, HIDDEN, VISIBLE, { kind: "timeout" }).state.catchingUp).toBe(false);
  });

  it("catches up after mounting in a hidden tab", () => {
    expect(after({ kind: "mounted", hidden: true }).state.catchingUp).toBe(true);
    expect(after({ kind: "mounted", hidden: true }, VISIBLE, answer(AT + 9000)).state.catchingUp).toBe(false);
  });

  it("keeps catching up when a poll that was on its way answers or fails while the tab is hidden", () => {
    expect(after(MOUNTED, TIMER, HIDDEN, answer(AT + 5200)).state.catchingUp).toBe(true);
    expect(after(MOUNTED, TIMER, HIDDEN, FAILURE).state.catchingUp).toBe(true);
  });
});

describe("the browser reporting online", () => {
  const ONLINE: PollEvent = { kind: "online" };

  it("polls at once, without waiting out the backoff", () => {
    expect(after(...TO_RECONNECTING, ...FAILED_POLL, ONLINE).action).toEqual(ASK);
  });

  it("keeps the backoff where it was", () => {
    const step = after(...TO_RECONNECTING, ...FAILED_POLL, ONLINE, FAILURE);

    expect(step.action).toEqual(wait(20000));
  });

  it("does not ask twice while a poll is on its way", () => {
    expect(after(MOUNTED, TIMER, ONLINE).action).toEqual(NOTHING);
  });
});

// A first load that fails is a failure by the same rules (spec #432 "The poll"): the page has no snapshot, and the poll
// fetches the first one. Only a 404 is Gone.
describe("a first load that failed", () => {
  const FAILED_LOAD = pollStart(AT, "failed");

  it("starts live, and is retried 2 s after the page mounted", () => {
    expect(FAILED_LOAD.connection).toBe("live");
    expect(from(FAILED_LOAD, MOUNTED).action).toEqual(wait(2000));
    expect(from(FAILED_LOAD, MOUNTED, TIMER).action).toEqual(ASK);
  });

  it("is Reconnecting when the retry fails too, with the backoff from 5 s", () => {
    const step = from(FAILED_LOAD, MOUNTED, ...FAILED_POLL);

    expect(step.action).toEqual(wait(5000));
    expect(step.state.connection).toBe("reconnecting");
    expect(from(step.state, ...FAILED_POLL).action).toEqual(wait(10000));
  });

  it("goes on as a live page once the retry answers, with no Back live", () => {
    const step = from(FAILED_LOAD, MOUNTED, TIMER, answer(AT + 2100));

    expect(step.action).toEqual(wait(5000));
    expect(step.state).toMatchObject({ connection: "live", lastGoodAt: AT + 2100, backLiveAt: null });
  });

  it("is Back live when a poll answers out of Reconnecting", () => {
    const step = from(FAILED_LOAD, MOUNTED, ...FAILED_POLL, TIMER, answer(AT + 7300));

    expect(step.state).toMatchObject({ connection: "live", backLiveAt: AT + 7300 });
  });

  it("waits for the return when the page mounts hidden", () => {
    const step = from(FAILED_LOAD, { kind: "mounted", hidden: true });

    expect(step.action).toEqual(NOTHING);
    expect(from(step.state, { kind: "visible" }).action).toEqual(ASK);
  });

  it("is a first failure too when the load fails in the browser, after the page mounted", () => {
    const step = after(MOUNTED, FAILURE);

    expect(step.action).toEqual(wait(2000));
    expect(step.state.connection).toBe("live");
  });
});

describe("a 404", () => {
  const NOT_FOUND: PollEvent = { kind: "not-found" };

  it("is Gone and ends the polling", () => {
    const step = after(MOUNTED, TIMER, NOT_FOUND);

    expect(step.action).toEqual(NOTHING);
    expect(step.state).toMatchObject({ connection: "gone", lastGoodAt: AT });
  });

  it("is Gone from the start when the first load answered it, and never polls", () => {
    const gone = pollStart(AT, "not-found");

    expect(gone.connection).toBe("gone");
    expect(from(gone, MOUNTED).action).toEqual(NOTHING);
    expect(from(gone, MOUNTED, TIMER).action).toEqual(NOTHING);
  });

  it("is Gone out of Reconnecting too", () => {
    expect(after(...TO_RECONNECTING, TIMER, NOT_FOUND).state.connection).toBe("gone");
  });

  it("stays Gone whatever happens next", () => {
    const gone = after(MOUNTED, TIMER, NOT_FOUND);
    const events: PollEvent[] = [
      TIMER,
      { kind: "visible" },
      { kind: "online" },
      { kind: "retry-now" },
      answer(AT + 9000),
      FAILURE,
    ];

    for (const event of events) {
      const step = from(gone.state, event);

      expect(step.action).toEqual(NOTHING);
      expect(step.state.connection).toBe("gone");
    }
  });
});
