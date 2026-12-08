import type { ChallengeStatus } from "../constants";
import { MAX_COUNT } from "../constants";

/**
 * Type of the current State of the per-challenge Counter.
 */
export interface CounterStatus {
  count: number;
  target: number;
}

type CounterDelta = 1 | -1;

/**
 * Answer to the question if the single Challenge is won by its Counter: its count is at or over its Target (3/3, 5/3).
 * @param currentCounter Information about the current count and also the currently set target of the counter.
 * @returns Either true or false depending on if the target on the counter is met by the count.
 */
export function isWonByCounter(currentCounter: CounterStatus): boolean {
  if (currentCounter.target === 0)
    return false;

  return currentCounter.count >= currentCounter.target;
}

/**
 * How far a Counter's count is over its Target: its Overshoot (GLOSSARY.md). 0 at or below the Target and without a Counter.
 * @param currentCounter the count and the Target; a Target of 0 is no Counter
 * @returns the Overshoot, 12 for 132 / 120
 */
export function overshoot(currentCounter: CounterStatus): number {
  if (currentCounter.target <= 0)
    return 0;

  return Math.max(currentCounter.count - currentCounter.target, 0);
}

/**
 * Calculates the next count to be shown on the individual shown challenge counter when increments or decrements are called.
 * @param currentCounter Information about the current count and also the currently set target of the counter.
 * @param delta Either 1 or -1 depending on emitted increment or decrement.
 * @returns The new **count** of the counter that called this: it counts on past its Target, between 0 and 9999.
 */
export function nextCount(currentCounter: CounterStatus, delta: CounterDelta): number {
  // Count cannot be incremented in this case
  if (currentCounter.target === 0)
    return currentCounter.count;

  // Between its two bounds: 0 and the largest count, which a Target does not lower
  return Math.min(Math.max(currentCounter.count + delta, 0), MAX_COUNT);
};

/** What `countedChallenge` reads of a Challenge. */
export interface CountedChallenge extends CounterStatus {
  status: ChallengeStatus;
  runningSince: string | Date | null;
}

/**
 * The count and status a Challenge has once a count is set, by the rule the server applies to a set count
 * (`setChallengeCounter`): clamped to 0 and 9999; at or over the Target it is Won; a Won Challenge whose count drops below
 * its Target is un-won, to active while its timer runs, else to not started. No Counter (Target 0) changes nothing.
 * @param challenge the Challenge before the count
 * @param count the count asked for, a whole number, not clamped
 * @returns the count and status to show until the server answers
 */
export function countedChallenge(challenge: CountedChallenge, count: number): { count: number; status: ChallengeStatus } {
  if (challenge.target === 0)
    return { count: challenge.count, status: challenge.status };

  const next = Math.min(Math.max(count, 0), MAX_COUNT);
  if (isWonByCounter({ count: next, target: challenge.target }))
    return { count: next, status: "won" };
  if (challenge.status === "won") {
    return {
      count: next,
      status: challenge.runningSince === null
        ? "todo"
        : "active",
    };
  }
  return { count: next, status: challenge.status };
}

/**
 * The Target, count and status a Challenge has once its Target is set, by the rule the server applies to a new Target
 * (`targetChange` in `server/db/queries/challenge.ts`): the count stays as it is, also over the new Target (#621); a
 * count at or over it is Won, and a Won Challenge whose count is below it is Open again, active while its timer runs,
 * else not started. Target 0 takes the Counter away; a Won Challenge is then Open again too. One table of cases holds this function and
 * the server's SQL together (`tests/support/rule-cases.ts`).
 * @param challenge the Challenge before the new Target
 * @param target the new Target, 0 for none
 * @returns the Target, count and status to show until the server answers
 */
export function retargetedChallenge(challenge: CountedChallenge, target: number): { target: number; count: number; status: ChallengeStatus } {
  const count = challenge.count;

  if (isWonByCounter({ count, target }))
    return { target, count, status: "won" };
  if (challenge.status === "won") {
    return {
      target,
      count,
      status: challenge.runningSince === null
        ? "todo"
        : "active",
    };
  }
  return { target, count, status: challenge.status };
}
