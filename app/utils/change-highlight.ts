import type { SnapshotChip, SnapshotComparison, SummaryChip } from "./snapshot-comparison";
import type { Translate } from "./translate";

// The Shared View's change highlight (B01, #438, spec #432; frame 17c): which rows of a new snapshot get the gold ring,
// and the words of each one's chip. The comparison (`compareSnapshots`) picks the chip; this module only words it, in the
// Viewer's language at the moment the chip shows (`chipWords`), so a language chosen meanwhile words it anew.

/** A row that gets the gold ring, with its chip, or no chip. */
export interface RowHighlight {
  /** The Challenge's id */
  id: string;
  /** The chip, which `chipWords` words; null for the ring alone */
  chip: SnapshotChip | null;
}

/**
 * The words of a chip, in the Viewer's language.
 * @param t the Viewer's translate function
 * @param chip the comparison's chip of a row, or of the summary
 * @returns its words: "Won", "Open", "87 → 88", "31 → 32 losses", "Reset", "Started", "Paused", "New", "Given up" or a Gauntlet's new Run, "Run 5"
 */
export function chipWords(t: Translate, chip: SnapshotChip | SummaryChip): string {
  switch (chip.kind) {
    case "won":
      return t("shared.highlight.won");
    case "open":
      return t("shared.highlight.open");
    case "count":
      return `${chip.from} → ${chip.to}`;
    case "losses":
      return t("shared.highlight.losses", { from: chip.from, to: chip.to }, chip.to);
    case "reset":
      return t("shared.highlight.reset");
    case "started":
      return t("shared.highlight.started");
    case "paused":
      return t("shared.highlight.paused");
    case "new":
      return t("shared.highlight.new");
    case "givenUp":
      return t("shared.highlight.givenUp");
    case "run":
      return t("shared.highlight.run", { run: chip.run });
  }
}

/**
 * The rows a new snapshot highlights: each changed and each new Challenge, in Workspace order. A deleted Challenge, a
 * reorder, a pin and a rename are no highlight, and an unchanged snapshot highlights nothing.
 * @param comparison the comparison of the snapshot before with the one now
 * @returns the highlighted rows
 */
export function rowHighlights(comparison: SnapshotComparison): RowHighlight[] {
  return comparison.challenges
    .filter(change => change.kind !== "left")
    .map(change => ({
      id: change.id,
      chip: change.chip ?? null,
    }));
}
