import type { Ref } from "vue";
import type { TickKind } from "../utils/motion/types";
import type { SharedWinnie } from "../utils/shared-view";
import type { SnapshotChip } from "../utils/snapshot-comparison";
// Vue and the modules are imported explicitly, as `use-row-travel.ts` does, so a story can import this file.
import { nextTick, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { chipWords, rowHighlights } from "../utils/change-highlight";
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

/** What the Shared View hands the moment. */
export interface SharedChangesList {
  /** The snapshot's Winnie */
  winnie: () => SharedWinnie;
  /** The Shared View's element, holding the summary and the list */
  root: () => HTMLElement | null;
}

/**
 * The text of every slot of the timers in an element, by the timer and the slot.
 * @param root the element
 * @returns each slot's character, keyed "{timer}:{pos}"
 */
function timerSlots(root: Element): Map<string, string> {
  const slots = new Map<string, string>();
  root.querySelectorAll("[data-digits]").forEach((digits, timer) => {
    digits.querySelectorAll<HTMLElement>("[data-pos]").forEach(slot => slots.set(`${timer}:${slot.dataset.pos}`, slot.textContent));
  });
  return slots;
}

/**
 * The slots of the timers in an element whose character differs from before.
 * @param root the element
 * @param before its slots before (`timerSlots`)
 * @returns the slots that changed
 */
function changedSlots(root: Element, before: Map<string, string>): HTMLElement[] {
  const changed: HTMLElement[] = [];
  root.querySelectorAll("[data-digits]").forEach((digits, timer) => {
    digits.querySelectorAll<HTMLElement>("[data-pos]").forEach((slot) => {
      const was = before.get(`${timer}:${slot.dataset.pos}`);
      if (was !== undefined && was !== slot.textContent)
        changed.push(slot);
    });
  });
  return changed;
}

/**
 * Plays what a new snapshot changed on the Shared View (B01, #438, spec #432; SharedView.dc.html `applyChange`). Every
 * changed and every new row gets the gold ring and its chip (`rowHighlights`); a changed count or Losses roll (R23) and the
 * changed digits of its Challenge Timer and of the Total Timer hop as at a minute (T03). The rows travel with R3b's row
 * travel (`travelRows`): a Won row carries its "Won" chip down to the Won Group and lands with its sticker (R17), an
 * un-won one carries "Open" back up (R18, #439), a reordered, pinned or unpinned row travels with no ring, the rows below a deleted one close
 * up, and the rows make room for a new one. A rename changes in place. A snapshot that changes nothing plays nothing.
 *
 * Under reduced motion nothing moves and the ring and the chip stay until the next change: B01's reduced end state.
 * @param o the snapshot and the Shared View's element
 * @returns the rows' highlights by Challenge id; `chipOf`, a row's chip in the language the page speaks now; and `faded`,
 *   which lets a highlight go once its fade has ended
 */
export function useSharedChanges(o: SharedChangesList) {
  const m = useWinniesMotion();
  const { t } = useI18n();
  const highlights: Ref<Record<string, ShownHighlight>> = ref({});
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
    const timers: { el: Element; kind: TickKind; slots: Map<string, string> }[] = [];
    const watched = rows.length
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
      : [];
    for (const { el, kind } of watched) {
      if (el) {
        timers.push({
          el,
          kind,
          slots: timerSlots(el),
        });
      }
    }

    if (comparison.challenges.length) {
      snapshots += 1;
      highlights.value = Object.fromEntries(rows.map(({ id, chip }) => [
        id,
        { chip, key: snapshots },
      ]));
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

      for (const { el, kind, slots } of timers) {
        const digits = changedSlots(el, slots);
        m.tick(digits, kind, "min", kind === "total"
          ? el.querySelector<HTMLElement>("[role=timer]")
          : undefined);
      }
    });
  }, { flush: "pre" });

  return {
    highlights,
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
