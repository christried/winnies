/**
 * The Winnie settings the Winnie's own row holds (#618, spec #603): Track losses, Players (#682) and "several at once"
 * (#684). The Create Winnie dialog sends them
 * with the name, the Winnie settings dialog saves each change through the Winnie's update. The Discord notifications
 * (#623) live in a table of their own and join the settings component beside these.
 */
export interface WinnieSettings {
  /** Whether every Challenge of the Winnie has a Loss counter: the Winnie's `trackLosses` column. */
  trackLosses: boolean;
  /** Whether the Winnie has Players, with the Bench in the Workspace (spec #481): the Winnie's `playersOn` column. */
  playersOn: boolean;
  /** Whether a Player can be on several Challenges at once (#684): the Winnie's `severalAtOnce` column. */
  severalAtOnce: boolean;
}

/**
 * A new Winnie's settings until the Owner changes them: it tracks no Losses and has no Players, each on one Challenge.
 * @returns the settings, a new object each time
 */
export function defaultWinnieSettings(): WinnieSettings {
  return { trackLosses: false, playersOn: false, severalAtOnce: false };
}

/**
 * The Winnie settings out of a Winnie row: what the settings component shows of it.
 * @param winnie the Winnie, as the store holds it
 * @param winnie.trackLosses whether it tracks Losses
 * @param winnie.playersOn whether it has Players
 * @param winnie.severalAtOnce whether a Player can be on several Challenges at once
 * @returns its settings
 */
export function winnieSettingsOf({ trackLosses, playersOn, severalAtOnce }: WinnieSettings): WinnieSettings {
  return { trackLosses, playersOn, severalAtOnce };
}
