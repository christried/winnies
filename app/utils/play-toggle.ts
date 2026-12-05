import type { MaterialIconName } from "./material-icons";
import type { TooltipWords } from "./tooltip";
import type { MessageKey, Translate } from "./translate";

/** What the play toggle shows for a state: its word, glyph and colour, and whether it can be pressed. */
export interface PlayToggleView {
  /** "Start", "Pause" or "Won", in the reader's language. */
  label: string;
  icon: Extract<MaterialIconName, "play_arrow" | "pause">;
  variant: "default" | "primary";
  /** Whether the timer shows as running: false for a Won Challenge, whatever `running` says. */
  running: boolean;
  /** A Won Challenge cannot start. */
  locked: boolean;
  /** The tooltip (#510). Start and Pause repeat the name, so they describe nothing; a Won one says why it does not react. */
  tooltip: TooltipWords;
}

/** A state's look, its words as message keys. */
interface PlayToggleLook extends Omit<PlayToggleView, "label" | "tooltip"> {
  label: MessageKey;
  tooltip: { text: MessageKey; describes: boolean };
}

// The words are 06-copy.md's `row.labels`, the component's own copy: the toggle has no text, so the word is its name.
const NOT_RUNNING: PlayToggleLook = {
  label: "ui.playToggle.start",
  icon: "play_arrow",
  variant: "default",
  running: false,
  locked: false,
  tooltip: { text: "ui.playToggle.startTip", describes: false },
};
const RUNNING: PlayToggleLook = {
  label: "ui.playToggle.pause",
  icon: "pause",
  variant: "primary",
  running: true,
  locked: false,
  tooltip: { text: "ui.playToggle.pauseTip", describes: false },
};
// A Won Challenge keeps the play glyph (the prototype's Won row draws it dimmed) and is named for what it is.
const WON: PlayToggleLook = {
  label: "ui.playToggle.won",
  icon: "play_arrow",
  variant: "default",
  running: false,
  locked: true,
  tooltip: { text: "ui.playToggle.wonTip", describes: true },
};

/**
 * The play toggle's look for the Challenge's state. A Won Challenge wins over a running timer: it shows as Won, never
 * running, and cannot be pressed.
 *
 * @param t the reader's translate function
 * @param running whether the Challenge's timer runs
 * @param won whether the Challenge is Won
 * @returns the label, icon, variant, whether it shows as running, whether it is locked, and its tooltip
 */
export function playToggleView(t: Translate, running: boolean, won: boolean): PlayToggleView {
  const look = won
    ? WON
    : running
      ? RUNNING
      : NOT_RUNNING;
  return {
    ...look,
    label: t(look.label),
    tooltip: {
      text: t(look.tooltip.text),
      describes: look.tooltip.describes,
    },
  };
}
