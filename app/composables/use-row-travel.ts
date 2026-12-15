import type { ComputedRef, InjectionKey } from "vue";
import type { Group, SortableChallenge } from "../../shared/utils/sort-challenge";
import type { TravelRow } from "../utils/row-travel";
// Vue and the modules are imported explicitly, as `use-winnies-motion.ts` does, so a component test can import this file. The
// live region is the caller's (`announce`): `useLiveRegion` reads Nuxt's state, which a component test's type check cannot see.
import { computed, inject, nextTick, provide, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { sortChallenges } from "../../shared/utils/sort-challenge";
import { wonSentence } from "../utils/live-sentences";
import { groupMoves, shownGroup, travelRows } from "../utils/row-travel";
import { isWonNews } from "../utils/won-news";
import { useWinniesMotion } from "./use-winnies-motion";

/** What a list hands its travel. */
export interface RowTravelList<T extends TravelRow & SortableChallenge> {
  /** The list's Challenges. */
  list: () => readonly T[];
  /** Every row element of the list with its Challenge's id, as `m.capture` takes them. */
  rows: () => [string, HTMLElement][];
  /** Says a sentence in the page's polite live region (`useLiveRegion().announce` in the Workspace). */
  announce: (sentence: string) => void;
  /**
   * How often a change the server refused was put back (the store's `takenBack`): a row that is Won again by that is
   * not announced, the toast says it. A list that takes nothing back leaves it out.
   */
  takenBack?: () => number;
}

/** Keeps a row in the Group it is in until its moment is over, whatever changes its Group meanwhile. */
export type HoldRow = (id: string, moment: Promise<unknown>) => void;

/** What a list gets from its travel. */
export interface RowTravel<T> {
  /** The Challenges in the order the list draws them: a held row still in the Group it is leaving. */
  shown: ComputedRef<T[]>;
  /** Holds a row in its Group while its moment plays (C01 before a Won row travels). */
  hold: HoldRow;
}

const HOLD_ROW_KEY: InjectionKey<HoldRow> = Symbol("hold-row");

/**
 * What a row calls when its moment starts, before its Group changes: the list above it keeps the row in place until the
 * moment is over.
 * @returns the list's hold; without a travelling list above, nothing holds
 */
export function useRowHold(): HoldRow {
  return inject(HOLD_ROW_KEY, () => {});
}

/**
 * Makes a list's rows travel when their Group changes (#420), whatever changed it: the Win toggle, the menu's Pin and
 * Unpin, a Counter at its Target, another device's change. Before the DOM shows the change the rows' places are captured;
 * once it shows it, the rows that changed Group travel (`travelRows`) and the others make room.
 *
 * A change shows at once and the row travels when its moment is over (#521): a row that is held (`hold`) reads Won but
 * stays in its Group while C01 plays, and travels when the hold ends. So the list draws `shown`, not its own order. A
 * change that is taken back, a refused Won, travels home the same way.
 *
 * The focus follows the row: a moved row's element leaves the document for a moment, which drops its focus, so the
 * element inside the row that had it (the Win toggle after a Won, the menu's trigger after a pin) takes it back. A Won
 * is said in the live region with the progress when the row shows it, except the one that completes the Winnie (the
 * summary says Complete), and except a row that is Won again because a refused un-win was put back. Under reduced motion the rows change place without travelling; the focus and the sentence are
 * the same.
 * @param o the list, its row elements and its live region
 * @returns the order to draw, and the hold for a row's moment
 */
export function useRowTravel<T extends TravelRow & SortableChallenge>(o: RowTravelList<T>): RowTravel<T> {
  const m = useWinniesMotion();
  const { t } = useI18n();

  /** The rows whose moment plays, each with the Group it stays in. */
  const held = ref(new Map<string, Group>());
  const groupShown = (row: T) => shownGroup({
    pinned: row.pinned,
    status: row.status,
    group: held.value.get(row.id),
  });
  const shown = computed(() => sortChallenges([
    ...o.list(),
  ], groupShown));

  const hold: HoldRow = (id, moment) => {
    const row = o.list().find(candidate => candidate.id === id);
    if (!row)
      return;
    held.value.set(id, groupShown(row));
    const release = () => held.value.delete(id);
    moment.then(release, release);
  };
  provide(HOLD_ROW_KEY, hold);

  // Copies of the fields the travel reads, so the watcher sees the list as it was before the change.
  const snapshot = () => ({
    rows: shown.value.map(row => ({
      id: row.id,
      game: row.game,
      pinned: row.pinned,
      status: row.status,
      group: groupShown(row),
    })),
    takenBack: o.takenBack?.() ?? 0,
  });
  const wonIn = (rows: readonly TravelRow[]) => rows.filter(row => row.status === "won").length;

  watch(snapshot, ({ rows: after, takenBack }, { rows: before, takenBack: takenBackBefore }) => {
    // The Won that completes the Winnie is the summary's to say: "Complete. Every Challenge Won!" (#424).
    const wasWon = new Map(before.map(row => [row.id, row.status === "won"]));
    const won = isWonNews({
      won: wonIn(before),
      takenBack: takenBackBefore,
    }, {
      won: wonIn(after),
      takenBack,
    })
      ? after.findLast(row => row.status === "won" && wasWon.get(row.id) === false)
      : undefined;
    const sentence = won && wonSentence(t, won.game, wonIn(after), after.length);
    if (sentence)
      o.announce(sentence);

    const moves = groupMoves(before, after);
    if (!moves.length || typeof document === "undefined")
      return;

    // Still the old DOM: a pre-flush watcher runs before the list renders the change.
    const rows = o.rows();
    const prev = m.capture(rows);
    const active = document.activeElement;
    const focused = active instanceof HTMLElement && rows.some(([id, el]) => moves.some(move => move.id === id) && el.contains(active))
      ? active
      : null;

    void nextTick(() => {
      travelRows(m, prev, o.rows(), moves);
      if (focused?.isConnected && document.activeElement !== focused)
        focused.focus({ preventScroll: true });
    });
  }, { flush: "pre" });

  return { shown, hold };
}
