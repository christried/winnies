import type { Translate } from "./translate";

/**
 * The won count the bar draws: a whole number from 0 to the total. A count over the total is full, one under zero is
 * empty, a fraction counts only the Challenges that are done, and a count that is not a number (NaN, Infinity) is
 * empty rather than a guess.
 * @param won the won Challenges
 * @param total all Challenges
 * @returns an integer in `0..max(total, 0)`
 */
export function clampedWon(won: number, total: number): number {
  if (!Number.isFinite(won) || !Number.isFinite(total))
    return 0;
  return Math.min(Math.max(Math.trunc(won), 0), Math.max(Math.trunc(total), 0));
}

/**
 * The share of the bar that is filled, in whole percent. Rounded half up, as the store's percent is, so the bar and
 * the "3 / 8 won · 38 %" label (R3's) agree. No Challenges is 0, not a division by zero.
 * @param won the won Challenges
 * @param total all Challenges
 * @returns an integer from 0 to 100
 */
export function progressPercent(won: number, total: number): number {
  if (!(total > 0))
    return 0;
  return Math.round(clampedWon(won, total) / total * 100);
}

/**
 * The summary's progress line beside the bar (#412, 06-copy.md A10): the won count, the total and the percent of
 * `progressPercent`, so the line and the bar never disagree.
 * @param t the reader's translate function
 * @param won the won Challenges
 * @param total all Challenges
 * @returns "3 / 8 won · 38%" ("3 / 8 gewonnen · 38 %"), or "No Challenges yet" for a Winnie without any
 */
export function progressLine(t: Translate, won: number, total: number): string {
  if (!(total > 0))
    return t("workspace.summary.noChallenges");
  return t("workspace.summary.progressLine", {
    won,
    total,
    percent: progressPercent(won, total),
  });
}
