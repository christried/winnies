import type { Translate } from "./translate";
import { challengeQuotaMessage } from "./add-challenge-form";
import { challengeRefusalOf } from "./challenge-fields";

/**
 * The error toast of a Duplicate the Challenge Quota refused (#418, #326): the Quota's sentence, worded as on the add
 * row (#415), since the code's own sentence (`errors.challengeQuota`) says "add".
 * @param thrown what the Duplicate's request threw
 * @param now the surface clock's reading, for the wait
 * @param t the reader's translate function, for the wait
 * @returns the sentence, or null for any other failure, which the app's usual error toast reports
 */
export function duplicateRefusalMessage(thrown: unknown, now: number, t: Translate): string | null {
  const refusal = challengeRefusalOf(thrown);
  return refusal?.code === "challenge-quota"
    ? challengeQuotaMessage(refusal.retryAt ?? null, now, t)
    : null;
}
