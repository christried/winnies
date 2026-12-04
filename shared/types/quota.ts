/**
 * What a 429 carries in `data` when a Quota refuses a creation.
 */
export interface QuotaRefusal {
  message: string;
  /** Which Quota refused. */
  reason: "winnie-quota" | "challenge-quota";
  /** How many creations that Quota allows in any rolling 24 hours. */
  limit: number;
  /** How many of them the Owner has left; fewer than the request asked for. */
  left: number;
  /** How many creations of that Quota the request asked for: 1, or the Challenges of the Winnie a Copy was to be made from. */
  asked: number;
  /** When the oldest counted creation turns 24 hours old and one more is left, as an ISO string; null when nothing is counted. */
  retryAt: string | null;
}

/**
 * What a 429 carries in `data` when a Winnie has no room for another Challenge.
 */
export interface FullWinnieRefusal {
  message: string;
  reason: "winnie-full";
  /** How many Challenges one Winnie holds. */
  limit: number;
}
