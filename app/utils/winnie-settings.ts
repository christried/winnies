/**
 * The Winnie settings the Winnie's own row holds (#618, spec #603): Track losses. The Create Winnie dialog sends them
 * with the name, the Winnie settings dialog saves each change through the Winnie's update. The Discord notifications
 * (#623) live in a table of their own and join the settings component beside these.
 */
export interface WinnieSettings {
  /** Whether every Challenge of the Winnie has a Loss counter: the Winnie's `trackLosses` column. */
  trackLosses: boolean;
}

/**
 * A new Winnie's settings until the Owner changes them: it tracks no Losses.
 * @returns the settings, a new object each time
 */
export function defaultWinnieSettings(): WinnieSettings {
  return { trackLosses: false };
}

/**
 * The Winnie settings out of a Winnie row: what the settings component shows of it.
 * @param winnie the Winnie, as the store holds it
 * @param winnie.trackLosses whether it tracks Losses
 * @returns its settings
 */
export function winnieSettingsOf({ trackLosses }: WinnieSettings): WinnieSettings {
  return { trackLosses };
}
