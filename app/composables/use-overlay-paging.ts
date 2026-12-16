import type { PageFill, PagingConfig, PagingEvent, PagingRow, PagingState, PagingStep } from "~/utils/overlay-paging";
import { DEFAULT_PAGING, pagedRows, pageFill, pageOf, pageRowCount, pagingAfter, pagingStart, shownRows } from "~/utils/overlay-paging";

// The Overlay's pages (#448, spec #432 "Overlay: paging"), the WON! stamp's queue (#449) and the hold of the Complete
// entrance (#450), by the Owner's paging (#688): the Challenges and seconds a page and the Won Challenges at the end or
// hidden. Every rule is in `~/utils/overlay-paging`: this file only feeds it the Challenges, the paging's config, the
// Wons the page reports and its own timer, and carries out the one action each step answers with.

/** What a step is fed, before the Challenges and the time are added. */
type PagingInput
  = | { kind: "timer" }
    | { kind: "rows" }
    | { kind: "wons"; ids: readonly string[]; complete: boolean }
    | { kind: "config"; config: PagingConfig };

/**
 * Pages a Winnie's Challenges, dealt evenly (#504) by the chosen count a page, turns the page by the chosen seconds and
 * plays a new Won's stamp.
 *
 * @param challenges the Winnie's Challenges, in any order
 * @param config how the pages run (`overlayPaging` of the Owner's settings); today's by default. A change deals the
 *   pages again in place.
 * @returns `shown`, every Challenge as the card shows it, in the Workspace's order, a Won held open or in its slot
 *   while its stamp is to come or on (the progress and the Complete count them all, hidden or not); `rows`, the page of
 *   them on show; `tallest`, the rows of the fullest page, which the card is as tall as; `page` and `pages`; `turn`,
 *   which counts the flips the card plays (a page that changes without it changes in place); `fill`, how the active dot
 *   fills, null for one page; `stamp`, the Won whose stamp shows and whether it is leaving, or null; `entrance`, true
 *   while the Complete entrance plays; and `won`, which the page calls with the Challenges a snapshot made Won
 */
export function useOverlayPaging<T extends PagingRow>(challenges: Ref<readonly T[]>, config: MaybeRefOrGetter<PagingConfig> = DEFAULT_PAGING) {
  const clock = useServerClock();
  const start = (at: number) => {
    const now = toValue(config);
    return pagingStart(pagedRows(challenges.value, { stamp: null, queue: [], config: now }).length, at, now);
  };
  const state = shallowRef<PagingState>(start(clock.now()).state);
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

  const paged = computed(() => pagedRows(challenges.value, state.value));

  onMounted(() => {
    // The first page's seconds start in the browser: the server's render is not the moment the card shows.
    const at = clock.now();
    carryOut(start(at), at);
    // A Challenge added or deleted, and with the Won ones hidden a Won taken back.
    watch(() => paged.value.length, () => send({ kind: "rows" }));
    watch(() => toValue(config), (next, before) => {
      if (next.size !== before.size || next.ms !== before.ms || next.hideWon !== before.hideWon)
        send({ kind: "config", config: next });
    });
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
    rows: computed(() => pageOf(paged.value, state.value.page, state.value.config.size)),
    tallest: computed(() => pageRowCount(paged.value.length, state.value.config.size)),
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
