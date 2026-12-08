import type { TooltipWords } from "./tooltip";
import type { Translate } from "./translate";

/** What the Loss counter says for its state (#619). */
export interface LossCounterView {
  /** The accessible name: the count and its word as the counter shows them, then the Challenge. */
  label: string;
  /** The word after the count, "loss" or "losses". */
  word: string;
  /** The tooltip. An open counter's repeats the action, so it describes nothing; a locked one says why it does not react. */
  tooltip: TooltipWords;
}

/**
 * The Loss counter's words (frame 06a, WorkspaceP6.dc.html `lossAria`, `lossTip`), in the reader's language.
 * @param t the reader's translate function
 * @param counter the counter's state
 * @param counter.losses the Challenge's Losses
 * @param counter.subject the Challenge's game
 * @param counter.locked the Challenge is Won: its Losses are locked in
 * @returns its name, its word and its tooltip
 */
export function lossCounterView(t: Translate, counter: { losses: number; subject: string; locked: boolean }): LossCounterView {
  const { losses: count, subject, locked } = counter;
  return {
    label: locked
      ? t("ui.lossCounter.lockedFor", { subject, count }, count)
      : t("ui.lossCounter.recordFor", { subject, count }, count),
    word: t("ui.lossCounter.word", {}, count),
    tooltip: locked
      ? {
          text: t("ui.lossCounter.locked"),
          describes: true,
        }
      : {
          text: t("ui.lossCounter.record"),
          describes: false,
        },
  };
}
