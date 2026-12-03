import type { ChallengeStatus } from "#shared/constants";
import type { TimerStatus } from "#shared/utils/timer";
import type { TimerState } from "./total-timer";
import { hasStarted, isRunning } from "#shared/utils/timer";

/** What the Challenge row reads of a Challenge to pick its look. */
export interface RowChallenge extends TimerStatus {
  status: ChallengeStatus;
  pinned: boolean;
}

/** The row's state: its surface, its lip and its timer's ink follow it. */
export type RowState = "open" | "running" | "won";

/** How a Challenge's row looks, and the words that say so to a screen reader. */
export interface RowLook {
  state: RowState;
  /** The Challenge Timer's state, which picks its ink and its spoken word. */
  timer: TimerState;
  /** The `push_pin` glyph beside the game: every Pinned Challenge, a Won one included (#181). */
  pinGlyph: boolean;
  /** The Lilac tape across the top-left corner: a Pinned Challenge in the Pinned Group, so never a Won one. */
  tape: boolean;
  /** The state words a screen reader hears after the game, besides the controls' names: "Pinned", "Running", "Won". */
  words: string[];
}

/**
 * The look of a Challenge's row (03-components.md `challenge-row`). Every state has a colour, a shape or an icon, and a
 * word (07-accessibility.md, "Non-colour cues"): running is the pink surface, the ring and "Running"; Won is the Matcha
 * surface, the sticker and "Won"; Pinned is the tape, the pin and "Pinned". A Won Challenge wins over a timer that
 * still says it runs, and a Won Pinned Challenge keeps its pin glyph but not its tape: it sits in the Won Group.
 * @param challenge the Challenge's status, pin and Challenge Timer
 * @returns the row's state, its timer's state, the pin and the tape, and the state words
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
  const words: string[] = [];
  if (challenge.pinned)
    words.push("Pinned");
  if (state === "running")
    words.push("Running");
  if (state === "won")
    words.push("Won");
  return {
    state,
    timer,
    pinGlyph: challenge.pinned,
    tape: challenge.pinned && !won,
    words,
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
