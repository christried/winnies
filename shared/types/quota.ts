/**
 * What a 429 carries in `data` when a Quota refuses a creation.
 */
export interface QuotaRefusal {
  /** Which Quota refused. */
  code: "winnie-quota" | "challenge-quota" | "avatar-quota";
  /** How many creations that Quota allows in any rolling 24 hours. */
  limit: number;
  /** How many of them the Owner has left; fewer than the request asked for. */
  left: number;
  /** How many creations of that Quota the request asked for: 1, or the Challenges of the Winnie a Copy was to be made from. */
  asked: number;
  /**
   * When enough counted creations have turned 24 hours old for `asked` to fit, as an ISO string (#550): with N asked and
   * L left, the moment the (N − L)-th oldest counted creation turns 24 hours old. For one creation, the oldest one's.
   * Null when `asked` would not fit even with nothing counted.
   */
  retryAt: string | null;
}

/**
 * What a 429 carries in `data` when a Winnie has no room for another Challenge.
 */
export interface FullWinnieRefusal {
  code: "winnie-full";
  /** How many Challenges one Winnie holds. */
  limit: number;
}
