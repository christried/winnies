import type { QuotaRefusal } from "../../shared/types/quota";
import { challengeQuotaMessage } from "./add-challenge-form";

/** What `$fetch` throws when `/api/challenges/:id/duplicate` refuses, as far as it is read here. */
interface FailedDuplicate {
  data?: { data?: Partial<Pick<QuotaRefusal, "reason" | "retryAt">> };
}

/**
 * The error toast of a Duplicate the Challenge Quota refused (#418, #326): the Quota's sentence, worded as on the add
 * row (#415), since the server's own says "add".
 * @param thrown what the Duplicate's request threw
 * @param now the surface clock's reading, for the wait
 * @returns the sentence, or null for any other failure, which the app's usual error toast reports
 */
export function duplicateRefusalMessage(thrown: unknown, now: number): string | null {
  const refusal = (thrown as FailedDuplicate | null)?.data?.data;
  return refusal?.reason === "challenge-quota"
    ? challengeQuotaMessage(refusal.retryAt ?? null, now)
    : null;
}
