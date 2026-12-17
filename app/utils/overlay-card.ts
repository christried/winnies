import type { ChallengeStatus } from "../../shared/constants";
import type { MoodWinnie } from "../../shared/utils/mood";
import type { WinnieState } from "../../shared/utils/winnie-state";
import type { Placement, Winner } from "./players";
import type { SharedPlayer } from "./shared-view";
import type { TimerState } from "./total-timer";
import type { Translate } from "./translate";
import { overshoot } from "../../shared/utils/counter";
// The pure side of the Overlay's corner card (#447, #184): what its pill says, how its Total Timer reads, and a row's
// Counter, and the shapes of the payload the card and its rows read. Nothing here reads a clock or the DOM.

/** What the row reads of a Challenge of the share payload. */
export interface OverlayRowChallenge {
  /** Its id, which the row carries as `data-row` */
  id: string;
  /** The game, up to two lines */
  game: string;
  /** Its Variant, empty for none: one line under the game while the settings show them (#689) */
  spec?: string;
  /** Won or not */
  status: ChallengeStatus;
  /** Pinned only orders the rows; the row shows no word for it */
  pinned: boolean;
  /** The Counter's count */
  count: number;
  /** The Counter's Target; 0 is no Counter */
  target: number;
  /** Its Losses (#620), shown while its Winnie tracks them */
  losses: number;
  /** The Challenge Timer's seconds before its current run */
  accumulatedSeconds: number;
  /** When the Challenge Timer started running, or null */
  runningSince: string | Date | null;
  /** The whole team plays it (All, #684): sent only while its Winnie has Players on (#685); its row shows All (#695) */
  allPlayers?: boolean;
}

/** What the card reads of the share payload's Winnie: its Challenges' timers too, for Winniebert's Mood (#694). */
export interface OverlayCardWinnie extends MoodWinnie {
  /** The Winnie's name, up to two lines */
  name: string;
  /** Whether it tracks Losses (#620): its rows show them only then. The Landing's Example run tracks none. */
  trackLosses?: boolean;
  /** The team, in the order added: sent only while its Winnie has Players on (#685); the rows show their chips (#695) */
  players?: SharedPlayer[];
  /** Who plays what, in the order they were put on: sent only while Players is on (#685) */
  assignments?: Placement[];
  /** Each Won Challenge's Winners: sent only while Players is on; its row shows them faded (#799, #855) */
  winners?: Winner[];
}

/**
 * The won-count pill under the card's Total Timer (#184 § 3).
 * @param t translates in the card's language: its Owner's on the Overlay, the visitor's in the Example run (#545)
 * @param won how many Challenges are Won
 * @param total how many Challenges the Winnie has
 * @returns "{won} / {n} won"
 */
export function wonCountText(t: Translate, won: number, total: number): string {
  return t("overlay.wonCount", { won, total });
}

/**
 * The line under the Complete banner's heading (#450): every Challenge is Won, and how many.
 * @param t translates in the card's language
 * @param won how many Challenges are Won: all of them
 * @param total how many Challenges the Winnie has
 * @returns "Every Challenge Won - {won} / {n} won"
 */
export function overlayCompleteLine(t: Translate, won: number, total: number): string {
  return t("overlay.complete.line", { won, total });
}

/**
 * The Total Timer's state for a Winnie state: its ink and its disc.
 * @param state where the Winnie stands
 * @returns notStarted, running, paused, givenUp or complete
 */
export function overlayTimerState(state: WinnieState): TimerState {
  return ({
    "not-started": "notStarted",
    "running": "running",
    "paused": "paused",
    "given-up": "givenUp",
    "complete": "complete",
  } as const)[state];
}

/** What a row's Counter well shows. */
export interface OverlayCounter {
  count: number;
  target: number;
  /** The count is at its Target or over it: the well turns Matcha, and Butter once it is over. */
  full: boolean;
  /** The Overshoot: how far the count is over its Target, 0 at it and below (#621). */
  over: number;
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
    over: overshoot(challenge),
  };
}
