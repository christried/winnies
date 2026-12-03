import type { SnapshotChip, SnapshotComparison } from "./snapshot-comparison";

// The Shared View's change highlight (B01, #438, spec #432; frame 17c): which rows of a new snapshot get the gold ring,
// and the words of each one's chip. The comparison (`compareSnapshots`) picks the chip; this module only words it.

/** A row that gets the gold ring, with the words of its chip, or no chip. */
export interface RowHighlight {
  /** The Challenge's id */
  id: string;
  /** The chip's words: "87 → 88", "Started", "Paused" or "New"; null for the ring alone */
  chip: string | null;
}

/**
 * The words of a chip.
 * @param chip the comparison's chip of a row
 * @returns its words, or null where the ring shows alone
 */
function chipWords(chip: SnapshotChip): string | null {
  switch (chip.kind) {
    case "count":
      return `${chip.from} → ${chip.to}`;
    case "started":
      return "Started";
    case "paused":
      return "Paused";
    case "new":
      return "New";
    // "Won" and "Open" and the row's travel to its Group are #439's: until then such a row gets the ring alone.
    case "won":
    case "open":
      return null;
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
      chip: change.chip && chipWords(change.chip),
    }));
}
