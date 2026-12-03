import type { WinnieState } from "#shared/utils/winnie-state";
import type { TimerState } from "./total-timer";
// The pure side of the Overlay's corner card (#447, #184): what its pill says, how its Total Timer reads, and a row's
// Counter. The card renders them; nothing here reads a clock or the DOM.

/**
 * The won-count pill under the card's Total Timer (#184 § 3).
 * @param won how many Challenges are Won
 * @param total how many Challenges the Winnie has
 * @returns "{won} / {n} won"
 */
export function wonCountText(won: number, total: number): string {
  return `${won} / ${total} won`;
}

/**
 * The Total Timer's state for a Winnie state: its ink and its disc.
 * @param state where the Winnie stands
 * @returns notStarted, running, paused or complete
 */
export function overlayTimerState(state: WinnieState): TimerState {
  return ({
    "not-started": "notStarted",
    "running": "running",
    "paused": "paused",
    "complete": "complete",
  } as const)[state];
}

/** What a row's Counter well shows. */
export interface OverlayCounter {
  count: number;
  target: number;
  /** The count has reached its Target: the well turns Matcha. */
  full: boolean;
}

/**
 * A row's Counter, read-only on the Overlay: the count and the Target, or nothing for a Challenge without a Target.
 * @param challenge the Challenge's count and Target (0 is no Target)
 * @param challenge.count its count
 * @param challenge.target its Target
 * @returns the well's content, or null
 */
export function overlayCounter(challenge: { count: number; target: number }): OverlayCounter | null {
  if (challenge.target <= 0)
    return null;
  return {
    count: challenge.count,
    target: challenge.target,
    full: challenge.count >= challenge.target,
  };
}
