import type { Translate } from "./translate";
import { formatDuration } from "../../shared/utils/timer";

// The words of the Complete area (#424, frame 10; #187 as #189 amends it: "Share it, or run it again." replaces the
// handoff's "Share it, or line up the next run.").

/** The toast after "Share the win" copied the Share Link. */
export const SHARE_COPIED_MESSAGE = "Shared View link copied.";

/** The sticky toast after "Run it again" made and selected the copy. */
export const RUN_IT_AGAIN_MESSAGE = "Fresh timers, same Challenges. OBS still shows the Complete Winnie, so copy the new Overlay link into it.";

/** The toast's action after "Run it again": it copies the copy's Overlay address. */
export const COPY_OVERLAY_LABEL = "Copy Overlay link";

/** What the toast says once its action copied the Overlay address. */
export const OVERLAY_COPIED_MESSAGE = "Copied. Paste it into your OBS Browser Source.";

/**
 * The line under "Every Challenge Won!".
 * @param t the reader's translate function
 * @param won how many Challenges are Won: all of them, as the Winnie is Complete
 * @param totalSeconds the Total Timer's seconds
 * @returns "{n} Challenges Won in {time} on the Total Timer. Share it, or run it again.", the time as the Total Timer shows
 * it
 */
export function completeLine(t: Translate, won: number, totalSeconds: number): string {
  return t("workspace.complete.line", {
    n: won,
    time: formatDuration(totalSeconds),
  }, won);
}
