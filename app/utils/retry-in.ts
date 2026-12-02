const MINUTE = 60_000;

/**
 * When a Quota lets the Owner create again, as the refusal words it (#172): "in 3 h 12 min", "in 2 h", "in 12 min",
 * "in 1 min". Rounded up to the minute, and never below one minute, so a moment that has just passed still reads as the
 * last minute. Worded once when the message opens; it does not count down.
 * @param retryAt the refusal's `retryAt`, an ISO string
 * @param now the surface clock's reading, in milliseconds since the epoch
 * @returns the wording after "Try again "
 */
export function retryIn(retryAt: string, now: number): string {
  const minutes = Math.max(1, Math.ceil((Date.parse(retryAt) - now) / MINUTE));
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0)
    return `in ${rest} min`;
  return rest === 0
    ? `in ${hours} h`
    : `in ${hours} h ${rest} min`;
}
