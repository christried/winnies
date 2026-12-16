import type { Ref } from "vue";
import type { SharedWinnie } from "../utils/shared-view";
import type { SnapshotChip, SummaryChip } from "../utils/snapshot-comparison";
// Vue and the modules are imported explicitly, as `use-row-travel.ts` does, so a component test can import this file.
import { nextTick, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { chipWords, rowHighlights } from "../utils/change-highlight";
import { holdDigits } from "../utils/changed-digits";
import { groupMoves, travelRows } from "../utils/row-travel";
import { snapshotComparison } from "../utils/snapshot-comparison";
import { useWinniesMotion } from "./use-winnies-motion";

/** A row's highlight as the list shows it. */
export interface ShownHighlight {
  /** The chip, which the list words in the Viewer's language (`chipWords`), or null for the ring alone */
  chip: SnapshotChip | null;
  /** Which snapshot it came with: a new one remounts the highlight, so it plays again */
  key: number;
}

/** The summary's highlight as the Shared View shows it (spec #165, #723). */
export interface ShownSummaryHighlight {
  /** The chip, "Given up" or "Paused", which the summary words in the Viewer's language (`chipWords`) */
  chip: SummaryChip;
  /** Which snapshot it came with: a new one remounts the highlight, so it plays again */
  key: number;
}

/** What the Shared View hands the moment. */
export interface SharedChangesList {
  /** The snapshot's Winnie */
  winnie: () => SharedWinnie;
  /** The Shared View's element, holding the summary and the list */
  root: () => HTMLElement | null;
}

/**
 * Plays what a new snapshot changed on the Shared View (B01, #438, spec #432; SharedView.dc.html `applyChange`). Every
 * changed and every new row gets the gold ring and its chip (`rowHighlights`); a changed count or Losses roll (R23) and the
 * changed digits of its Challenge Timer and of the Total Timer hop as at a minute (T03). The rows travel with R3b's row
 * travel (`travelRows`): a Won row carries its "Won" chip down to the Won Group and lands with its sticker (R17), an
 * un-won one carries "Open" back up (R18, #439), a reordered, pinned or unpinned row travels with no ring, the rows below a deleted one close
 * up, and the rows make room for a new one. A rename changes in place. A snapshot that changes nothing plays nothing.
 *
 * A give up and a pick up again (spec #165, #723) ring the summary with the chip "Given up" or "Paused". A changed or a
 * new Briefing (#766) rings its card with the chip "Briefing updated", open or folded; a removed one simply goes.
 *
 * Under reduced motion nothing moves and the ring and the chip stay until the next change: B01's reduced end state.
 * @param o the snapshot and the Shared View's element
 * @returns the rows' highlights by Challenge id; `chipOf`, a row's chip in the language the page speaks now; and `faded`,
 *   which lets a highlight go once its fade has ended; the same for the summary: `summary`, `summaryChip` and
 *   `summaryFaded`; and for the Briefing's card: `briefing` (the snapshot it came with, or null) and `briefingFaded`
 */
export function useSharedChanges(o: SharedChangesList) {
  const m = useWinniesMotion();
  const { t } = useI18n();
  const highlights: Ref<Record<string, ShownHighlight>> = ref({});
  const summary: Ref<ShownSummaryHighlight | null> = ref(null);
  // The Briefing's card's highlight, by the snapshot it came with.
  const briefing: Ref<number | null> = ref(null);
  let snapshots = 0;

  const rowEls = (): [string, HTMLElement][] => [
    ...o.root()?.querySelectorAll<HTMLElement>("[data-row]") ?? [],
  ].map(el => [el.dataset.row!, el]);

  // A pre-flush watcher, so the old rows' places and digits are read before the list shows the new snapshot.
  watch(o.winnie, (after, before) => {
    const root = o.root();
    if (!before || !root || after === before)
      return;

    const comparison = snapshotComparison(before, after);
    const prev = m.capture(rowEls());
    const moves = groupMoves(before.challenges, after.challenges);
    const rows = rowHighlights(comparison);
    // Only what the comparison saw changing hops: a running timer's own second is its clock's to move.
    const hop = holdDigits(rows.length
      ? [
          {
            el: root.querySelector("[data-hero]"),
            kind: "total" as const,
          },
          ...rows.map(({ id }) => ({
            el: root.querySelector(`[data-row="${id}"]`),
            kind: "row" as const,
          })),
        ]
      : []);

    if (comparison.challenges.length || comparison.summary || comparison.briefing) {
      snapshots += 1;
      highlights.value = Object.fromEntries(rows.map(({ id, chip }) => [
        id,
        { chip, key: snapshots },
      ]));
      summary.value = comparison.summary
        ? { chip: comparison.summary, key: snapshots }
        : null;
      briefing.value = comparison.briefing === "changed" || comparison.briefing === "new"
        ? snapshots
        : null;
    }

    void nextTick(() => {
      travelRows(m, prev, rowEls(), moves);

      for (const change of comparison.challenges) {
        const count = change.changes.find(c => c.kind === "count");
        if (count?.kind === "count")
          m.roll(root.querySelector<HTMLElement>(`[data-row="${change.id}"] [data-count]`), Math.sign(count.to - count.from));
        // A Loss rolls its number as a count does (#620).
        const losses = change.changes.find(c => c.kind === "losses");
        if (losses?.kind === "losses")
          m.roll(root.querySelector<HTMLElement>(`[data-row="${change.id}"] [data-losses]`), Math.sign(losses.to - losses.from));
      }

      hop(m);
    });
  }, { flush: "pre" });

  return {
    highlights,
    summary,
    briefing,
    /**
     * Lets the Briefing's highlight go once its fade has ended, unless a newer one has taken its place.
     * @param key the snapshot the highlight came with
     */
    briefingFaded(key: number) {
      if (briefing.value === key)
        briefing.value = null;
    },
    /**
     * The words of the summary's chip, in the language the page speaks now.
     * @returns "Given up" or "Paused", or null while the summary has no highlight
     */
    summaryChip(): string | null {
      return summary.value
        ? chipWords(t, summary.value.chip)
        : null;
    },
    /**
     * Lets the summary's highlight go once its fade has ended, unless a newer one has taken its place.
     * @param key the snapshot the highlight came with
     */
    summaryFaded(key: number) {
      if (summary.value?.key === key)
        summary.value = null;
    },
    /**
     * The words of a row's chip, in the language the page speaks now: a language chosen while it shows words it anew.
     * @param id the Challenge's id
     * @returns the chip's words, or null for the ring alone
     */
    chipOf(id: string): string | null {
      const chip = highlights.value[id]?.chip;
      return chip
        ? chipWords(t, chip)
        : null;
    },
    /**
     * Lets a row's highlight go once its fade has ended, unless a newer one has taken its place.
     * @param id the Challenge's id
     * @param key the snapshot the highlight came with
     */
    faded(id: string, key: number) {
      if (highlights.value[id]?.key !== key)
        return;
      const { [id]: _gone, ...rest } = highlights.value;
      highlights.value = rest;
    },
  };
}
