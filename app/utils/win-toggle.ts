// What the win toggle's tooltip says (#510, spec #495). Explicit imports only, so a node test runs it.
import type { TooltipWords } from "./tooltip";
import type { Translate } from "./translate";

/**
 * The win toggle's tooltip for its Challenge's state. An un-win of a Challenge with a Counter sets the count one below its
 * Target, so the toggle says so there. "Mark Won" is the start of an Open toggle's name ("Mark Won, Hades"): it describes
 * nothing. The Won words say what a press does, which the name ("Won · undo, Hades") does not, so they are its
 * description.
 *
 * @param t the reader's translate function
 * @param won whether the Challenge is Won
 * @param counter whether the Challenge has a Counter
 * @returns the bubble's text and whether it describes the toggle
 */
export function winToggleTooltip(t: Translate, won: boolean, counter: boolean): TooltipWords {
  if (!won) {
    return {
      text: t("ui.winToggle.markWon"),
      describes: false,
    };
  }
  return {
    text: t(counter
      ? "ui.winToggle.unwinCounter"
      : "ui.winToggle.unwin"),
    describes: true,
  };
}
