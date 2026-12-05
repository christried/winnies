// What the win toggle's tooltip says (#510, spec #495). Explicit imports only, so a node test runs it.
import type { TooltipWords } from "./tooltip";

// "Mark Won" is the start of an Open toggle's name ("Mark Won, Hades"): it describes nothing. The Won words say what a
// press does, which the name ("Won · undo, Hades") does not, so they are its description.
const OPEN: TooltipWords = { text: "Mark Won", describes: false };
const WON: TooltipWords = { text: "Un-win: back to Open", describes: true };
const WON_WITH_COUNTER: TooltipWords = { text: "Un-win: Counter goes one below its Target", describes: true };

/**
 * The win toggle's tooltip for its Challenge's state. An un-win of a Challenge with a Counter sets the count one below its
 * Target, so the toggle says so there.
 *
 * @param won whether the Challenge is Won
 * @param counter whether the Challenge has a Counter
 * @returns the bubble's text and whether it describes the toggle
 */
export function winToggleTooltip(won: boolean, counter: boolean): TooltipWords {
  if (!won)
    return OPEN;
  return counter
    ? WON_WITH_COUNTER
    : WON;
}
