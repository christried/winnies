import type { TravelRow } from "../utils/row-travel";
// Vue and the modules are imported explicitly, as `use-winnies-motion.ts` does, so a story can import this file. The
// live region is the caller's (`announce`): `useLiveRegion` reads Nuxt's state, which a story's type check cannot see.
import { nextTick, watch } from "vue";
import { wonSentence } from "../utils/live-sentences";
import { groupMoves, travelRows } from "../utils/row-travel";
import { useWinniesMotion } from "./use-winnies-motion";

/** What a list hands its travel. */
export interface RowTravelList {
  /** The list's Challenges in the order it shows them (`sortChallenges`). */
  list: () => readonly TravelRow[];
  /** Every row element of the list with its Challenge's id, as `m.capture` takes them. */
  rows: () => [string, HTMLElement][];
  /** Says a sentence in the page's polite live region (`useLiveRegion().announce` in the Workspace). */
  announce: (sentence: string) => void;
}

/**
 * Makes a list's rows travel when their Group changes (#420), whatever changed it: the Win toggle, the menu's Pin and
 * Unpin, a Counter at its Target, another device's change. Before the DOM shows the change the rows' places are captured;
 * once it shows it, the rows that changed Group travel (`travelRows`) and the others make room.
 *
 * The focus follows the row: a moved row's element leaves the document for a moment, which drops its focus, so the
 * element inside the row that had it (the Win toggle after a Won, the menu's trigger after a pin) takes it back. A Won
 * is said in the live region with the progress, except the one that completes the Winnie (the summary says Complete).
 * Under reduced motion the rows change place without travelling; the focus and the sentence are the same.
 * @param o the list, its row elements and its live region
 */
export function useRowTravel(o: RowTravelList): void {
  const m = useWinniesMotion();

  // Copies of the fields the travel reads, so the watcher sees the list as it was before the change.
  const snapshot = () => o.list().map(({ id, game, pinned, status }) => ({ id, game, pinned, status }));

  watch(snapshot, (after, before) => {
    const moves = groupMoves(before, after);
    if (!moves.length || typeof document === "undefined")
      return;

    // Still the old DOM: a pre-flush watcher runs before the list renders the change.
    const rows = o.rows();
    const prev = m.capture(rows);
    const active = document.activeElement;
    const held = active instanceof HTMLElement && rows.some(([id, el]) => moves.some(move => move.id === id) && el.contains(active))
      ? active
      : null;

    void nextTick(() => {
      travelRows(m, prev, o.rows(), moves);
      if (held?.isConnected && document.activeElement !== held)
        held.focus({ preventScroll: true });

      // The Won that completes the Winnie is the summary's to say: "Complete. Every Challenge Won!" (#424).
      const won = moves.findLast(move => move.to === "won");
      const sentence = won && wonSentence(won.game, after.filter(row => row.status === "won").length, after.length);
      if (sentence)
        o.announce(sentence);
    });
  }, { flush: "pre" });
}
