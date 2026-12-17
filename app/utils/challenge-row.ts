import type { ChallengeStatus } from "#shared/constants";
import type { SurpriseEntry } from "#shared/utils/surprise";
import type { TimerStatus } from "#shared/utils/timer";
import type { TimerState } from "./total-timer";
import type { Translate } from "./translate";
import { hasStarted, isRunning } from "#shared/utils/timer";

/** What the Challenge row reads of a Challenge to pick its look. */
export interface RowChallenge extends TimerStatus {
  status: ChallengeStatus;
  pinned: boolean;
}

/**
 * What the Challenge row shows of a Challenge: its look, its game, Variant and Note, its Losses and its Target. A stored
 * Challenge is one; a Suggestion's preview (#860) is built by `suggestedChallenge`.
 */
export interface ShownChallenge extends RowChallenge {
  game: string;
  spec: string;
  note: string | null;
  /** The Counter's Target; 0 for none */
  target: number;
  losses: number;
  /** Its Challenge Timer's time when the current Run began (spec #698) */
  runStartSeconds: number;
}

/**
 * The row a Suggestion would become (spec #849 story 36, #860): not started, nothing lost, unpinned, without a Note, and
 * a Counter for a Target above 1.
 * @param entry the Suggestion
 * @returns what its preview row shows
 */
export function suggestedChallenge(entry: Pick<SurpriseEntry, "game" | "winCondition" | "target">): ShownChallenge {
  return {
    game: entry.game,
    spec: entry.winCondition,
    note: null,
    status: "todo",
    pinned: false,
    target: entry.target > 1
      ? entry.target
      : 0,
    losses: 0,
    runStartSeconds: 0,
    accumulatedSeconds: 0,
    runningSince: null,
  };
}

/** The row's state: its surface, its lip and its timer's ink follow it. */
export type RowState = "open" | "running" | "won";

/** How a Challenge's row looks. */
export interface RowLook {
  state: RowState;
  /** The Challenge Timer's state, which picks its ink and its spoken word. */
  timer: TimerState;
  /** The Lilac tape across the top-left corner: a Pinned Challenge in the Pinned Group, so never a Won one. */
  tape: boolean;
}

/**
 * The look of a Challenge's row (03-components.md `challenge-row`). Every state has a colour, a shape or an icon, and a
 * word (07-accessibility.md, "Non-colour cues"): running is the pink surface and the ring, Won the Matcha surface and
 * the sticker, Pinned the tape. No state has a pill (#499): the words are the Challenge Timer's spoken state ("running",
 * "won"), the toggles' names and, for Pinned, a visually hidden word beside the game. A Won Challenge wins over a timer
 * that still says it runs, and a Won Pinned Challenge has no tape: it sits in the Won Group.
 * @param challenge the Challenge's status, pin and Challenge Timer
 * @returns the row's state, its timer's state and the tape
 */
export function challengeRowLook(challenge: RowChallenge): RowLook {
  const won = challenge.status === "won";
  const running = !won && isRunning(challenge);
  const state: RowState = won
    ? "won"
    : running
      ? "running"
      : "open";
  const timer: TimerState = won
    ? "complete"
    : running
      ? "running"
      : hasStarted(challenge)
        ? "paused"
        : "notStarted";
  return {
    state,
    timer,
    tape: challenge.pinned && !won,
  };
}

/**
 * The accessible name of a row's control: its label, then the game it belongs to, as the maintainer worded it for #416
 * ("Start, Elden Ring", "Mark Won, Hades"), one message in the reader's language (spec #483). Without a game the label
 * stands alone, as outside a row.
 * @param t the reader's translate function
 * @param label the control's own word, e.g. "Start" or "Won - undo"
 * @param game the row's game
 * @returns what a screen reader announces for the control
 */
export function controlName(t: Translate, label: string, game: string | undefined): string {
  return game
    ? t("ui.controlName", { label, game })
    : label;
}
