import type { WinnieState } from "../../shared/utils/winnie-state";
import { formatDuration } from "../../shared/utils/timer";

// The Workspace's tab title (#176, #426): the Winnie state read from another tab. The layout feeds it once per second
// from its surface clock, hidden tab or not; Reduce motion leaves it alone.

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
 * @param winnie the selected Winnie, or null with none
 * @param productName the build's name (`brand.name`): "Winnies", or "Winnies Staging" on staging
 * @returns "▶ {total} · {winnie}" Running, "❚❚ {total} · {winnie}" Paused, "✿ Complete · {winnie}" Complete,
 * "{winnie} · {product}" Not started, the product name alone with no Winnie; `{total}` in the Total Timer's format
 */
export function tabTitle(winnie: TabTitleWinnie | null, productName: string): string {
  if (!winnie)
    return productName;

  switch (winnie.state) {
    case "running":
      return `▶ ${formatDuration(winnie.totalSeconds)} · ${winnie.name}`;
    case "paused":
      return `❚❚ ${formatDuration(winnie.totalSeconds)} · ${winnie.name}`;
    case "complete":
      return `✿ Complete · ${winnie.name}`;
    case "not-started":
      return `${winnie.name} · ${productName}`;
  }
}
