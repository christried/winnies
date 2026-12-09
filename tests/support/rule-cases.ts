import type { ChallengeStatus } from "../../shared/constants";

// The rules the Workspace predicts a change by, as one table of cases (spec #517: client and server use one
// definition). The server writes them in SQL (`targetChange` in `server/db/queries/challenge.ts`; `winChallengeIn`,
// `unwinChallengeIn` and `stopEverything` in `server/db/queries/completion.ts`), the Workspace in the shared functions
// (`retargetedChallenge`, `wonChallenge`, `unwonChallenge`, `stoppedTimer`). Both run every case here: the shared
// functions in their unit tests, the server in `tests/api/prediction-rule.test.ts`. A rule changed on one side only
// fails the other side's test.

/** Where a case's Challenge stands before the change. */
export interface RuleStart {
  status: ChallengeStatus;
  /** The Counter's Target; 0 for no Counter */
  target: number;
  count: number;
  /** Its Challenge Timer runs */
  running?: boolean;
  /** Its Challenge Timer ran before and stands, so it holds time */
  ran?: boolean;
}

/** The moment the unit tests make a change at. */
export const RULE_NOW = Date.parse("2026-10-03T18:10:00.000Z");
/** How long a running timer has run at `RULE_NOW`, in the unit tests. */
export const RULE_RUNNING_SECONDS = 10;
/** What a timer that ran before holds, in the unit tests. */
export const RULE_RAN_SECONDS = 30;

/**
 * A case's Challenge as the shared functions read it. The API test builds the same Challenge through the routes and
 * checks that the server reads it so.
 * @param start where the Challenge stands
 * @returns the fields the rules read
 */
export function challengeAt(start: RuleStart) {
  return {
    status: start.status,
    target: start.target,
    count: start.count,
    accumulatedSeconds: start.ran
      ? RULE_RAN_SECONDS
      : 0,
    runningSince: start.running
      ? new Date(RULE_NOW - RULE_RUNNING_SECONDS * 1000).toISOString()
      : null,
  };
}

/** A new Target, or the Counter taken away. */
export interface RetargetCase {
  name: string;
  before: RuleStart;
  /** The new Target; 0 takes the Counter away */
  target: number;
  after: { target: number; count: number; status: ChallengeStatus };
}

export const RETARGET_CASES: readonly RetargetCase[] = [
  {
    name: "Open below its Target, its Counter taken away",
    before: { status: "todo", target: 5, count: 2 },
    target: 0,
    after: { target: 0, count: 2, status: "todo" },
  },
  {
    name: "Open and running, its Counter taken away",
    before: {
      status: "active",
      target: 5,
      count: 2,
      running: true,
    },
    target: 0,
    after: { target: 0, count: 2, status: "active" },
  },
  {
    name: "Won at its Target, its Counter taken away",
    before: { status: "won", target: 3, count: 3 },
    target: 0,
    after: { target: 0, count: 3, status: "todo" },
  },
  {
    name: "Open, its Target lowered to its count",
    before: { status: "todo", target: 6, count: 4 },
    target: 4,
    after: { target: 4, count: 4, status: "won" },
  },
  {
    name: "Open, its Target lowered below its count",
    before: { status: "todo", target: 6, count: 4 },
    target: 2,
    after: { target: 2, count: 4, status: "won" },
  },
  {
    name: "Open, its Target raised",
    before: { status: "todo", target: 5, count: 2 },
    target: 8,
    after: { target: 8, count: 2, status: "todo" },
  },
  {
    name: "Won, its Target raised past its count",
    before: { status: "won", target: 3, count: 3 },
    target: 5,
    after: { target: 5, count: 3, status: "todo" },
  },
  {
    // Not active, as an un-win makes it: a new Target reads only whether the timer runs.
    name: "Won after its timer ran, its Target raised past its count",
    before: {
      status: "won",
      target: 3,
      count: 3,
      ran: true,
    },
    target: 5,
    after: { target: 5, count: 3, status: "todo" },
  },
  {
    name: "Won past its Target, its Target lowered",
    before: { status: "won", target: 5, count: 8 },
    target: 2,
    after: { target: 2, count: 8, status: "won" },
  },
  {
    name: "Won past its Target, its Target raised to its count",
    before: { status: "won", target: 5, count: 8 },
    target: 8,
    after: { target: 8, count: 8, status: "won" },
  },
  {
    name: "Won past its Target, its Target raised past its count",
    before: { status: "won", target: 5, count: 8 },
    target: 9,
    after: { target: 9, count: 8, status: "todo" },
  },
  {
    name: "Won past its Target, its Counter taken away",
    before: { status: "won", target: 5, count: 8 },
    target: 0,
    after: { target: 0, count: 8, status: "todo" },
  },
];

/** A Won. */
export interface WinCase {
  name: string;
  before: RuleStart;
  after: { status: "won"; count: number; runningSince: null; resumeOnStart: false };
  /** The Challenge Timer ran until the Won: the time it ran is added to what it held */
  banks: boolean;
}

export const WIN_CASES: readonly WinCase[] = [
  {
    name: "Open without a Counter",
    before: { status: "todo", target: 0, count: 0 },
    after: {
      status: "won",
      count: 0,
      runningSince: null,
      resumeOnStart: false,
    },
    banks: false,
  },
  {
    name: "Open with a Counter below its Target",
    before: { status: "todo", target: 5, count: 2 },
    after: {
      status: "won",
      count: 5,
      runningSince: null,
      resumeOnStart: false,
    },
    banks: false,
  },
  {
    name: "Open and running",
    before: {
      status: "active",
      target: 0,
      count: 0,
      running: true,
    },
    after: {
      status: "won",
      count: 0,
      runningSince: null,
      resumeOnStart: false,
    },
    banks: true,
  },
  {
    name: "Won already, at its Target",
    before: { status: "won", target: 3, count: 3 },
    after: {
      status: "won",
      count: 3,
      runningSince: null,
      resumeOnStart: false,
    },
    banks: false,
  },
  {
    name: "Won already, past its Target",
    before: { status: "won", target: 3, count: 5 },
    after: {
      status: "won",
      count: 5,
      runningSince: null,
      resumeOnStart: false,
    },
    banks: false,
  },
];

/** An un-win. */
export interface UnwinCase {
  name: string;
  before: RuleStart;
  after: { status: ChallengeStatus; count: number };
}

export const UNWIN_CASES: readonly UnwinCase[] = [
  {
    name: "Won at its Target",
    before: { status: "won", target: 3, count: 3 },
    after: { status: "todo", count: 2 },
  },
  {
    name: "Won past its Target, its Overshoot gone",
    before: { status: "won", target: 3, count: 5 },
    after: { status: "todo", count: 2 },
  },
  {
    name: "Won at a Target of 1",
    before: { status: "won", target: 1, count: 1 },
    after: { status: "todo", count: 0 },
  },
  {
    name: "Won without a Counter",
    before: { status: "won", target: 0, count: 0 },
    after: { status: "todo", count: 0 },
  },
  {
    name: "Won after its timer ran",
    before: {
      status: "won",
      target: 3,
      count: 3,
      ran: true,
    },
    after: { status: "active", count: 2 },
  },
  {
    name: "Open below its Target, which has nothing to reverse",
    before: { status: "todo", target: 5, count: 2 },
    after: { status: "todo", count: 2 },
  },
];

/** A timer that a completing write stops: the Total Timer, when the last Open Challenge is Won. */
export interface StopCase {
  name: string;
  /** The timer runs before the write */
  running: boolean;
  /** The time it ran is added to what it held */
  banks: boolean;
}

export const STOP_CASES: readonly StopCase[] = [
  { name: "a running timer", running: true, banks: true },
  { name: "a timer that stands", running: false, banks: false },
];
