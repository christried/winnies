import type { PageFill, PagingEvent, PagingState, PagingStep } from "~/utils/overlay-paging";
import { pageFill, pageOf, pagingAfter, pagingStart } from "~/utils/overlay-paging";

// The Overlay's pages (#448, spec #432 "Overlay: paging"). Every rule is in `~/utils/overlay-paging`: this file only
// feeds it the count of Challenges and its own timer, and carries out the one action each step answers with.

/**
 * Pages a Winnie's Challenges five at a time and turns the page every 10 s.
 *
 * @param challenges the Challenges in the Workspace's order
 * @returns `rows`, the page on show; `page` and `pages`; `turn`, which counts the flips the card plays (a page that
 *   changes without it changes in place); and `fill`, how the active dot fills, null for one page
 */
export function useOverlayPaging<T>(challenges: Ref<readonly T[]>) {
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

  function send(event: { kind: "timer" } | { kind: "rows"; count: number }) {
    const at = clock.now();
    carryOut(pagingAfter(state.value, { ...event, at } as PagingEvent), at);
  }

  onMounted(() => {
    // The first page's 10 s start in the browser: the server's render is not the moment the card shows.
    const at = clock.now();
    carryOut(pagingStart(challenges.value.length, at), at);
    watch(() => challenges.value.length, count => send({ kind: "rows", count }));
  });

  onUnmounted(() => clearTimeout(timer));

  return {
    rows: computed(() => pageOf(challenges.value, state.value.page)),
    page: computed(() => state.value.page),
    pages: computed(() => state.value.pages),
    turn: computed(() => state.value.turn),
    fill,
  };
}
