import type { ChallengeStatus } from "../constants";
import type { TimerStatus } from "./timer";
import { elapsedSeconds } from "./timer";

// What a Won and an un-win do to a Challenge and its timers, as the server's queries write them (`winChallengeIn`,
// `unwinChallengeIn` and `stopEverything` in `server/db/queries/completion.ts`). The Workspace applies them to show a
// change before the server answered (spec #517); the server's answer then replaces what they predicted. The two sides
// are held together by one table of cases, which these functions' unit tests and the server's API tests both run
// (`tests/support/rule-cases.ts`).

/** What a Won and an un-win read of a Challenge. */
export interface WinnableChallenge extends TimerStatus {
  status: ChallengeStatus;
  count: number;
  target: number;
}

/**
 * A timer once it is stopped: the time it ran is banked.
 * @param timer the Total Timer or a Challenge Timer
 * @param now the moment it stops
 * @returns the timer's two fields, stopped
 */
export function stoppedTimer(timer: TimerStatus, now: number): { accumulatedSeconds: number; runningSince: null } {
  return {
    accumulatedSeconds: elapsedSeconds(timer, now),
    runningSince: null,
  };
}

/**
 * What a Won sets on its Challenge: it is Won, a Counter below its Target stands at it (one past it keeps its
 * Overshoot), its Challenge Timer stops, and Start Winnie no longer resumes it.
 * @param challenge the Challenge before the Won
 * @param now the moment of the Won
 * @returns the fields a Won changes
 */
export function wonChallenge(challenge: WinnableChallenge, now: number) {
  return {
    status: "won" as const,
    count: challenge.target > 0
      ? Math.max(challenge.count, challenge.target)
      : challenge.count,
    ...stoppedTimer(challenge, now),
    resumeOnStart: false,
  };
}

/**
 * What an un-win sets on its Challenge: it is Open again, active once its timer has run, and a Won Challenge's Counter
 * goes one below its Target, its Overshoot gone, so a Counter at or over its Target always means Won. Its timer is not restarted.
 * @param challenge the Challenge before the un-win
 * @returns the fields an un-win changes
 */
export function unwonChallenge(challenge: WinnableChallenge): { status: ChallengeStatus; count: number } {
  return {
    status: challenge.accumulatedSeconds > 0
      ? "active"
      : "todo",
    count: challenge.status === "won" && challenge.target > 0
      ? Math.max(challenge.target - 1, 0)
      : challenge.count,
  };
}
