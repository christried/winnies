import type { ChallengeStatus } from "../constants";

/**
 * Type of the current State of the per-challenge Counter.
 */
export interface CounterStatus {
  count: number;
  target: number;
}

type CounterDelta = 1 | -1;

/**
 * Answer to the question if the single Challenge is won by hitting the target on the Counter (e.g. 3/3).
 * @param currentCounter Information about the current count and also the currently set target of the counter.
 * @returns Either true or false depending on if the target on the counter is met by the count.
 */
export function isWonByCounter(currentCounter: CounterStatus): boolean {
  if (currentCounter.target === 0)
    return false;

  return currentCounter.count >= currentCounter.target;
}

/**
 * Calculates the next count to be shown on the individual shown challenge counter when increments or decrements are called.
 * @param currentCounter Information about the current count and also the currently set target of the counter.
 * @param delta Either 1 or -1 depending on emitted increment or decrement.
 * @returns The new **count** of the counter that called this.
 */
export function nextCount(currentCounter: CounterStatus, delta: CounterDelta): number {
  // Count cannot be incremented in this case
  if (currentCounter.target === 0)
    return currentCounter.count;

  // Count cannot be decremented in this case
  if (currentCounter.count === 0 && delta === -1)
    return currentCounter.count;

  // Count is above target or would be above target and stays as is
  if ((currentCounter.count + delta) > currentCounter.target)
    return currentCounter.target;

  return currentCounter.count + delta;
};

/** What `countedChallenge` reads of a Challenge. */
export interface CountedChallenge extends CounterStatus {
  status: ChallengeStatus;
  runningSince: string | Date | null;
}

/**
 * The count and status a Challenge has once a count is set, by the rule the server applies to a set count
 * (`setChallengeCounter`): clamped to 0 and the Target; reaching the Target wins; a Won Challenge whose count drops below
 * its Target is un-won, to active while its timer runs, else to not started. No Counter (Target 0) changes nothing.
 * @param challenge the Challenge before the count
 * @param count the count asked for, a whole number, not clamped
 * @returns the count and status to show until the server answers
 */
export function countedChallenge(challenge: CountedChallenge, count: number): { count: number; status: ChallengeStatus } {
  if (challenge.target === 0)
    return { count: challenge.count, status: challenge.status };

  const next = Math.min(Math.max(count, 0), challenge.target);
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
 * (`targetChange` in `server/db/queries/challenge.ts`): the count never exceeds it, a count that reaches it is Won, and a
 * Won Challenge whose count is below it is Open again, active while its timer runs, else not started. Target 0 takes the
 * Counter away and keeps the count; a Won Challenge is then Open again too. One table of cases holds this function and
 * the server's SQL together (`tests/support/rule-cases.ts`).
 * @param challenge the Challenge before the new Target
 * @param target the new Target, 0 for none
 * @returns the Target, count and status to show until the server answers
 */
export function retargetedChallenge(challenge: CountedChallenge, target: number): { target: number; count: number; status: ChallengeStatus } {
  const count = target === 0
    ? challenge.count
    : Math.min(challenge.count, target);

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
