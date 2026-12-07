import type { Translate } from "./translate";

const MINUTE = 60_000;
// The Quota counts a rolling 24 hours, so no wait is longer.
const MOST_MINUTES = 24 * 60;

/**
 * When a Quota lets the Owner create again, as the refusal words it (#172), one whole sentence in the reader's language
 * (spec #483): "Try again in 3 h 12 min.", "Try again in 2 h.", "Try again in 12 min.", "Try again in 1 min.". Rounded up to the minute, and never below one minute, so a moment that has just passed still reads as the
 * last minute, and never above 24 hours: the Quota frees a creation when it turns 24 hours old, so a longer wait is only
 * a browser clock behind the server's. Worded once when the message opens; it does not count down.
 * @param retryAt the refusal's `retryAt`, an ISO string
 * @param now the surface clock's reading, in milliseconds since the epoch
 * @param t the reader's translate function
 * @returns the sentence
 */
export function retryMessage(retryAt: string, now: number, t: Translate): string {
  const minutes = Math.min(MOST_MINUTES, Math.max(1, Math.ceil((Date.parse(retryAt) - now) / MINUTE)));
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0)
    return t("errors.retry.minutes", { minutes: rest });
  return rest === 0
    ? t("errors.retry.hours", { hours })
    : t("errors.retry.hoursMinutes", { hours, minutes: rest });
}

/**
 * A Quota's sentence followed by its wait (#550), as the Challenge Quota's refusal of a Copy words it: "It has 8
 * Challenges, and you have 5 of today’s 200 left. Try again in 3 h 12 min.". Without a `retryAt`, the sentence alone.
 * @param sentence what the refusal says before the wait
 * @param retryAt the refusal's `retryAt`, an ISO string; null or absent when the server sent none
 * @param now the surface clock's reading, in milliseconds since the epoch
 * @param t the reader's translate function
 * @returns the sentence, with the wait when there is one
 */
export function withRetryMessage(sentence: string, retryAt: string | null | undefined, now: number, t: Translate): string {
  return retryAt
    ? `${sentence} ${retryMessage(retryAt, now, t)}`
    : sentence;
}
