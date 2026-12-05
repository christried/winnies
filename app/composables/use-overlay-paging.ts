import type { PageFill, PagingEvent, PagingRow, PagingState, PagingStep } from "~/utils/overlay-paging";
import { pageFill, pageOf, pagingAfter, pagingStart, shownRows } from "~/utils/overlay-paging";

// The Overlay's pages (#448, spec #432 "Overlay: paging"), the WON! stamp's queue (#449) and the hold of the Complete
// entrance (#450). Every rule is in
// `~/utils/overlay-paging`: this file only feeds it the Challenges, the Wons the page reports and its own timer, and
// carries out the one action each step answers with.

/** What a step is fed, before the Challenges and the time are added. */
type PagingInput = { kind: "timer" } | { kind: "rows" } | { kind: "wons"; ids: readonly string[]; complete: boolean };

/**
 * Pages a Winnie's Challenges, at most five a page and dealt evenly (#504), turns the page every 10 s and plays a new Won's stamp.
 *
 * @param challenges the Winnie's Challenges, in any order
 * @returns `shown`, every Challenge as the card shows it, in the Workspace's order, a Won held open or in its slot
 *   while its stamp is to come or on; `rows`, the page of them on show; `page` and `pages`; `turn`, which counts the
 *   flips the card plays (a page that changes without it changes in place); `fill`, how the active dot fills, null for
 *   one page; `stamp`, the Won whose stamp shows and whether it is leaving, or null; `entrance`, true while the
 *   Complete entrance plays; and `won`, which the page calls with the Challenges a snapshot made Won
 */
export function useOverlayPaging<T extends PagingRow>(challenges: Ref<readonly T[]>) {
  const clock = useServerClock();
  const state = shallowRef<PagingState>(pagingStart(challenges.value.length, clock.now()).state);
  const fill = shallowRef<PageFill | null>(pageFill(state.value, clock.now()));
  let timer: ReturnType<typeof setTimeout> | undefined;

  function carryOut(step: PagingStep, at: number) {
    if (step.state !== state.value) {
      state.value = step.state;
      fill.value = pageFill(step.state, at);
    }
    clearTimeout(timer);
    if (step.action.kind === "wait")
      timer = setTimeout(send, step.action.ms, { kind: "timer" });
  }

  function send(event: PagingInput) {
    const at = clock.now();
    carryOut(pagingAfter(state.value, { ...event, rows: challenges.value, at } as PagingEvent), at);
  }

  onMounted(() => {
    // The first page's 10 s start in the browser: the server's render is not the moment the card shows.
    const at = clock.now();
    carryOut(pagingStart(challenges.value.length, at), at);
    watch(() => challenges.value.length, () => send({ kind: "rows" }));
  });

  onUnmounted(() => clearTimeout(timer));

  const shown = computed(() => shownRows(challenges.value, state.value));
  const stamp = computed(() => {
    const on = state.value.stamp;
    return on && (on.phase === "show" || on.phase === "leave")
      ? { id: on.id, leaving: on.phase === "leave" }
      : null;
  });

  return {
    shown,
    rows: computed(() => pageOf(shown.value, state.value.page)),
    page: computed(() => state.value.page),
    pages: computed(() => state.value.pages),
    turn: computed(() => state.value.turn),
    fill,
    stamp,
    entrance: computed(() => state.value.entrance?.phase === "on"),
    /**
     * Queues the stamps of the Challenges a snapshot made Won. Called before the snapshot renders, so a Won row never
     * shows in the Won Group ahead of its stamp.
     * @param ids their ids, in Workspace order
     * @param complete the snapshot showed the Winnie's first completion: the Complete entrance follows the stamps
     */
    won(ids: readonly string[], complete = false) {
      send({ kind: "wons", ids, complete });
    },
  };
}
