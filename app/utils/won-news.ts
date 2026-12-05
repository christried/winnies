// When more Won Challenges are news. Winniebert's Cheer and the live region's "… Won" follow what the list shows, whatever
// made the Won: the Win toggle, a Counter at its Target, another device. A change the server refused is put back, and a
// row that is Won again by that is no news: the error toast is its announcement (spec #517, stories 8 and 13).

/** What a watcher of the Wons reads of the list at one moment. */
export interface WonLook {
  /** How many Challenges are Won */
  won: number;
  /** How often a refused change was put back so far (the store's `takenBack`) */
  takenBack: number;
}

/**
 * Whether the list has a Won to cheer and to announce since the last look.
 * @param before the list at the last look
 * @param after the list now
 * @returns true when more Challenges are Won and no refused change was put back in between
 */
export function isWonNews(before: WonLook, after: WonLook): boolean {
  return after.won > before.won && after.takenBack === before.takenBack;
}
