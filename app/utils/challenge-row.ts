import type { ChallengeStatus } from "#shared/constants";
import type { TimerStatus } from "#shared/utils/timer";
import type { StatePillVariant } from "./state-pill";
import type { TimerState } from "./total-timer";
import { hasStarted, isRunning } from "#shared/utils/timer";

/** What the Challenge row reads of a Challenge to pick its look. */
export interface RowChallenge extends TimerStatus {
  status: ChallengeStatus;
  pinned: boolean;
}

/** The row's state: its surface, its lip and its timer's ink follow it. */
export type RowState = "open" | "running" | "won";

/** A state pill a row can show beside its game. */
export type RowPill = Extract<StatePillVariant, "pinned" | "running" | "won">;

/** How a Challenge's row looks, and the words that say its state. */
export interface RowLook {
  state: RowState;
  /** The Challenge Timer's state, which picks its ink and its spoken word. */
  timer: TimerState;
  /** The Lilac tape across the top-left corner: a Pinned Challenge in the Pinned Group, so never a Won one. */
  tape: boolean;
  /**
   * The state pills beside the game, each its icon and its word (`UiStatePill`): Pinned (`push_pin`) on every Pinned
   * Challenge, a Won one included (#181), then Running or Won.
   */
  pills: RowPill[];
}

/**
 * The look of a Challenge's row (03-components.md `challenge-row`). Every state has a colour, a shape or an icon, and a
 * word (07-accessibility.md, "Non-colour cues"): running is the pink surface, the ring and the Running pill; Won is the
 * Matcha surface, the sticker and the Won pill; Pinned is the tape and the Pinned pill with its pin. A Won Challenge wins
 * over a timer that still says it runs, and a Won Pinned Challenge keeps its Pinned pill but not its tape: it sits in
 * the Won Group.
 * @param challenge the Challenge's status, pin and Challenge Timer
 * @returns the row's state, its timer's state, the tape, and the state pills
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
  const pills: RowPill[] = [];
  if (challenge.pinned)
    pills.push("pinned");
  if (state !== "open")
    pills.push(state);
  return {
    state,
    timer,
    tape: challenge.pinned && !won,
    pills,
  };
}

/**
 * The accessible name of a row's control: its label, then the game it belongs to, as the maintainer worded it for #416
 * ("Start, Elden Ring", "Mark Won, Hades"). Without a game the label stands alone, as outside a row.
 * @param label the control's own word, e.g. "Start" or "Won · undo"
 * @param game the row's game
 * @returns what a screen reader announces for the control
 */
export function controlName(label: string, game: string | undefined): string {
  return game
    ? `${label}, ${game}`
    : label;
}
