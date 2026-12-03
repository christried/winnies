import type { QuotaRefusal } from "../../shared/types/quota";
import { plural } from "./plural";
import { retryIn } from "./retry-in";

/** The success toast of Duplicate Winnie (#187). No action. */
export const DUPLICATED_MESSAGE = "Duplicated. Fresh timers, same Challenges.";

/** The Winnie a Duplicate Winnie was asked for, as the refusal names it. */
export interface DuplicateOriginal {
  name: string;
  /** How many Challenges the copy would have taken out of the Challenge Quota. */
  challengeCount: number;
}

interface FailedFetch {
  data?: {
    data?: Partial<QuotaRefusal>;
  };
}

/**
 * The error toast of a Duplicate Winnie a Quota refused (#413, #187's copy). Nothing was copied. The Winnie Quota's says
 * when to try again, worded once as Create Winnie's (#172); the Challenge Quota's says how many are left, with no wait.
 * @param thrown what `$fetch` threw
 * @param original the Winnie that was to be copied
 * @param now the surface clock's reading, for the wait
 * @returns the toast's sentence, or null when no Quota refused, and the usual error toast speaks
 */
export function duplicateRefusal(thrown: unknown, original: DuplicateOriginal, now: number): string | null {
  const refusal = (thrown as FailedFetch | null)?.data?.data;
  const opening = `Couldn’t duplicate ${original.name}.`;
  if (refusal?.reason === "winnie-quota") {
    const quota = `${opening} You can create ${refusal.limit} Winnies per day.`;
    return refusal.retryAt
      ? `${quota} Try again ${retryIn(refusal.retryAt, now)}.`
      : quota;
  }
  if (refusal?.reason === "challenge-quota")
    return `${opening} It has ${plural(original.challengeCount, "Challenge")}, and you have ${refusal.left} of today’s ${refusal.limit} left.`;
  return null;
}
