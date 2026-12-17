import type { StateWinnie, WinnieState } from "../../shared/utils/winnie-state";
import type { Translate } from "./translate";
import { elapsedSeconds, formatDuration } from "../../shared/utils/timer";
import { winnieState } from "../../shared/utils/winnie-state";

// The Workspace's tab title (#176, #426): the Winnie state read from another tab. The layout feeds it once per second
// from its surface clock, hidden tab or not; Reduce motion leaves it alone. The Shared View's (#444) reads the share
// snapshot the same way.

/** What the tab title shows of the selected Winnie. */
export interface TabTitleWinnie {
  /** The Winnie's name. */
  name: string;
  /** Its Winnie state. */
  state: WinnieState;
  /** Its Total Timer's elapsed seconds. */
  totalSeconds: number;
}

/**
 * The tab title for the selected Winnie.
 * @param t the reader's translate function: only the words Complete and Given up are translated
 * @param winnie the selected Winnie, or null with none
 * @param productName the build's name (`brand.name`): "Winnies", or "Winnies Staging" on staging
 * @returns the product name, then " - " and what the Winnie's state shows: "{product} - ▶ {total} - {winnie}" Running,
 * "{product} - ❚❚ {total} - {winnie}" Paused, "{product} - ✿ Complete - {winnie}" Complete,
 * "{product} - ⚑ Given up - {winnie}" Given up, "{product} - {winnie}" Not started, the product name alone with no
 * Winnie; `{total}` in the Total Timer's format
 */
export function tabTitle(t: Translate, winnie: TabTitleWinnie | null, productName: string): string {
  if (!winnie)
    return productName;

  return `${productName} - ${winnieTitle(t, winnie)}`;
}

/**
 * What the tab title shows of the Winnie, after the product name.
 * @param t the reader's translate function
 * @param winnie the selected Winnie
 * @returns the Winnie's part of the tab title
 */
function winnieTitle(t: Translate, winnie: TabTitleWinnie): string {
  switch (winnie.state) {
    case "running":
      return `▶ ${formatDuration(winnie.totalSeconds)} - ${winnie.name}`;
    case "paused":
      return `❚❚ ${formatDuration(winnie.totalSeconds)} - ${winnie.name}`;
    case "complete":
      return t("common.tabTitleComplete", { name: winnie.name });
    case "given-up":
      return t("common.tabTitleGivenUp", { name: winnie.name });
    case "not-started":
      return winnie.name;
  }
}

/**
 * What the Shared View's tab shows, read off the share snapshot.
 * @param winnie the snapshot's Winnie, or undefined before there is one
 * @param gone whether the Share Link is Gone
 * @param now the surface clock's time in milliseconds, which moves the Total Timer once per second
 * @returns the Winnie as the tab title reads it; null when Gone or with no snapshot, which is the plain product title
 */
export function sharedTabWinnie(winnie: (StateWinnie & { name: string }) | undefined, gone: boolean, now: number): TabTitleWinnie | null {
  if (!winnie || gone)
    return null;

  return {
    name: winnie.name,
    state: winnieState(winnie),
    totalSeconds: elapsedSeconds({ accumulatedSeconds: winnie.totalAccumulatedSeconds, runningSince: winnie.totalRunningSince }, now),
  };
}
