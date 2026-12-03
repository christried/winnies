// The rules of the one poll behind the Shared View and the Overlay (#433, spec #432 "The poll", #173), with no Nuxt, no
// browser and no clock in it so the node tests drive it: the state and an event in, the next state and what to do next
// out. `useSharedPoll` runs the timers and the requests around it and holds no rule of its own.

/** Between two polls while the answers are good, also while the Winnie is Complete. */
export const POLL_INTERVAL_MS = 5000;
/** A poll with no answer after this long has failed. */
export const POLL_TIMEOUT_MS = 5000;
/** After the first failure, before the retry nobody sees. */
export const SILENT_RETRY_MS = 2000;
/** Between the retries while Reconnecting; the last one repeats. */
export const BACKOFF_MS: readonly number[] = Object.freeze([5000, 10000, 20000, 30000]);

/** Where a surface's connection stands: Gone is a Share Link that answers 404, on the first load or to a poll. */
export type PollConnection = "live" | "reconnecting" | "gone";

/** The poll's state. A surface reads the first three fields; the rest is the rules' own bookkeeping. */
export interface PollState {
  connection: PollConnection;
  /** When the last good answer came, in the clock's milliseconds; the page's own load until the first poll answers. */
  lastGoodAt: number;
  /** When a good answer last ended a Reconnecting (Back live); null until that happens. */
  backLiveAt: number | null;
  /** Whether the last poll failed while live: the next failure in a row is Reconnecting. */
  failedOnce: boolean;
  /** Which of `BACKOFF_MS` the next failure waits. */
  backoffStep: number;
  /** Whether a poll is on its way. */
  asking: boolean;
  /** Whether the tab is hidden. */
  hidden: boolean;
  /**
   * Whether the tab is hidden, or back and the poll it asked on return has neither answered nor failed: the freshness
   * line holds meanwhile, so it never flashes stale (#437).
   */
  catchingUp: boolean;
}

/** What can move the poll on. */
export type PollEvent
  /** The page is in the browser; `hidden` is the tab's visibility then. */
  = | { kind: "mounted"; hidden: boolean }
  /** The wait of the last step's `wait` action is over. */
    | { kind: "timer" }
  /** The poll got a good answer, at `at` in the clock's milliseconds. */
    | { kind: "answer"; at: number }
  /** The poll, or a first load still on its way when the page mounted, failed: a network error or any status that is not 404. */
    | { kind: "failure" }
  /** The poll got no answer within the `timeoutMs` of its `poll` action. */
    | { kind: "timeout" }
  /** The poll's answer, or that of a first load still on its way when the page mounted, was a 404. */
    | { kind: "not-found" }
    | { kind: "hidden" }
    | { kind: "visible" }
  /** The browser reports that it is online again. */
    | { kind: "online" }
  /** The Viewer pressed "Retry now". */
    | { kind: "retry-now" };

/**
 * What the composable does after a step. Each one replaces the one before, so a pending wait is dropped:
 * `poll` asks now and gives up after `timeoutMs`; `wait` sends a `timer` event after `ms`; `idle` plans nothing.
 */
export type PollAction
  = | { kind: "poll"; timeoutMs: number }
    | { kind: "wait"; ms: number }
    | { kind: "idle" };

/** The outcome of one event. */
export interface PollStep {
  state: PollState;
  action: PollAction;
}

/**
 * How the page's first load ended, as far as it has: `data` with the snapshot or still on its way, `failed` with a
 * network error or any status that is not 404, `not-found` with a 404.
 */
export type FirstLoad = "data" | "failed" | "not-found";

/**
 * The poll of a page that has just loaded. A first load that failed is the first failure, so the poll retries it in
 * silence and fetches the page's first snapshot; one that answered 404 is Gone from the start.
 *
 * @param at when the page loaded, in the clock's milliseconds
 * @param load how the first load ended
 * @returns the state before the first event
 */
export function pollStart(at: number, load: FirstLoad = "data"): PollState {
  return {
    connection: load === "not-found"
      ? "gone"
      : "live",
    lastGoodAt: at,
    backLiveAt: null,
    failedOnce: load === "failed",
    backoffStep: 0,
    asking: false,
    hidden: false,
    catchingUp: false,
  };
}

const IDLE: PollAction = Object.freeze({ kind: "idle" });

/**
 * Asks now, unless a poll is on its way already or the tab is hidden.
 *
 * @param state the state before
 * @returns the step that polls, or the one that does nothing
 */
function ask(state: PollState): PollStep {
  if (state.asking || state.hidden)
    return { state, action: IDLE };

  return {
    state: { ...state, asking: true },
    action: { kind: "poll", timeoutMs: POLL_TIMEOUT_MS },
  };
}

/**
 * Plans the next poll, unless the tab is hidden: the return polls at once then.
 *
 * @param state the state after the event
 * @param ms how long to wait
 * @returns the step that waits, or the one that does nothing
 */
function waitFor(state: PollState, ms: number): PollStep {
  return {
    state,
    action: state.hidden
      ? IDLE
      : { kind: "wait", ms },
  };
}

/**
 * A poll that failed: the silent retry first, Reconnecting and its backoff from the second in a row.
 *
 * @param state the state before
 * @returns the step that waits for the retry
 */
function afterFailure(state: PollState): PollStep {
  // A failure while hidden is not the catch-up poll's: that one is asked on return.
  const catchingUp = state.hidden;
  if (state.connection === "live" && !state.failedOnce) {
    return waitFor({
      ...state,
      asking: false,
      failedOnce: true,
      catchingUp,
    }, SILENT_RETRY_MS);
  }

  const last = BACKOFF_MS.length - 1;
  const step = Math.min(state.backoffStep, last);
  return waitFor({
    ...state,
    connection: "reconnecting",
    asking: false,
    catchingUp,
    backoffStep: Math.min(step + 1, last),
  }, BACKOFF_MS[step]!);
}

/** What the poll hands a surface to compare (#434): the current snapshot and the one before it. */
export interface PollSnapshots<T> {
  snapshot: T;
  /** The snapshot before the last good answer; undefined until the first one. */
  previous: T | undefined;
}

/**
 * The snapshots after one event. Only a good answer moves them, so after Back live `previous` is the last good snapshot
 * before the outage and a comparison covers everything missed.
 *
 * @param snapshots the snapshots before
 * @param event what happened; a good answer carries its snapshot as `data`
 * @returns the snapshots after (the same object when nothing changed)
 */
export function snapshotsAfter<T>(snapshots: PollSnapshots<T>, event: PollEvent | { kind: "answer"; at: number; data: T }): PollSnapshots<T> {
  if (!("data" in event))
    return snapshots;

  return { snapshot: event.data, previous: snapshots.snapshot };
}

/**
 * The poll after one event.
 *
 * @param state the state before
 * @param event what happened
 * @returns the state after (a new object when it changed) and what to do next
 */
export function pollAfter(state: PollState, event: PollEvent): PollStep {
  // Gone ends the polling: nothing brings a deleted Winnie back.
  if (state.connection === "gone")
    return { state, action: IDLE };

  switch (event.kind) {
    case "mounted":
      // A first load that failed is retried as a poll that failed is.
      return waitFor({ ...state, hidden: event.hidden, catchingUp: event.hidden }, state.failedOnce
        ? SILENT_RETRY_MS
        : POLL_INTERVAL_MS);
    case "timer":
    case "online":
      return ask(state);
    case "visible":
      return ask({ ...state, hidden: false });
    case "hidden":
      return {
        state: { ...state, hidden: true, catchingUp: true },
        action: IDLE,
      };
    case "retry-now":
      // A press is a visible tab, whatever the last visibility event said.
      return ask({ ...state, hidden: false, backoffStep: 0 });
    case "answer":
      return waitFor({
        ...state,
        connection: "live",
        lastGoodAt: event.at,
        backLiveAt: state.connection === "reconnecting"
          ? event.at
          : state.backLiveAt,
        failedOnce: false,
        backoffStep: 0,
        asking: false,
        // An answer while hidden is not the catch-up poll's: that one is asked on return.
        catchingUp: state.hidden,
      }, POLL_INTERVAL_MS);
    case "failure":
    case "timeout":
      return afterFailure(state);
    case "not-found":
      return {
        state: {
          ...state,
          connection: "gone",
          asking: false,
          catchingUp: false,
        },
        action: IDLE,
      };
  }
}
