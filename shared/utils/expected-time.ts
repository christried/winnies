import type { CounterStatus } from "./counter";

// A Variant's Expected time is for one Unit (GLOSSARY.md, ADR 0016, #838): a Won Challenge without a Counter is one
// Unit, one with a Counter as many as its Counter stood at, and the Expected time drawn from counted times is the median
// of their times per Unit. A Variant is Countable when an Admin marks it so, until then when any of its counted times
// came from a Challenge with a Counter. The server reads the median and Countable in SQL (`countingTimes` and
// `expectedTimeOf` in `server/db/queries/time-checks.ts`); one table of cases holds both sides together
// (`tests/support/expected-time-cases.ts`).

/** A counted time as the Expected time reads it: its seconds and its Units. */
export interface TimeInUnits {
  seconds: number;
  units: number;
}

/**
 * The Units a Won Challenge's time counts with unless an Admin corrects them: its Counter's count, its Overshoot
 * included, and 1 without a Counter. A Won Challenge's count is at or over its Target, so at least 1.
 * @param counter the Challenge's count and Target; a Target of 0 is no Counter
 * @returns its Units
 */
export function unitsOf(counter: CounterStatus): number {
  return counter.target > 0
    ? Math.max(counter.count, 1)
    : 1;
}

/**
 * The time of one Unit: a time over its Units, rounded to the second.
 * @param seconds a time of all its Units, in seconds
 * @param units its Units, at least 1
 * @returns the time of one Unit, in whole seconds
 */
export function secondsPerUnit(seconds: number, units: number): number {
  return Math.round(seconds / units);
}

/**
 * The median of counted times per Unit: of an even number the mean of the middle two, rounded to the second.
 * @param times the counted times that count, each with its Units
 * @returns the median in seconds, or null for none
 */
export function medianPerUnit(times: readonly TimeInUnits[]): number | null {
  if (times.length === 0)
    return null;

  const perUnit = times.map(one => one.seconds / one.units).toSorted((a, b) => a - b);
  const middle = Math.floor(perUnit.length / 2);
  return Math.round(perUnit.length % 2 === 1
    ? perUnit[middle]!
    : (perUnit[middle - 1]! + perUnit[middle]!) / 2);
}

/**
 * Whether a Variant is Countable: the Admin's choice, and without one whether any of its counted times that count came
 * from a Challenge with a Counter.
 * @param choice the Admin's choice, null for none
 * @param counted its counted times that count, each with whether its Challenge had a Counter
 * @returns true when its Expected time is for one Unit of a Counter
 */
export function isCountable(choice: boolean | null, counted: readonly { counter: boolean }[]): boolean {
  return choice ?? counted.some(one => one.counter);
}
