import type { PollEvent, PollState } from "~/utils/shared-poll";
import { pollAfter } from "~/utils/shared-poll";

/** One poll's request, and what its outcome is to the poll rules. */
export interface PollRequest<T> {
  /** Asks the server. The signal aborts it: a poll that timed out, or a page that was left. */
  ask: (signal: AbortSignal) => Promise<T>;
  /** Takes the answer of the poll that is still the current one, and says it to the rules. */
  answered: (data: T) => PollEvent;
  /** Says a failed request of the poll that is still the current one to the rules. */
  failed: (error: unknown) => PollEvent;
}

/**
 * Runs the poll rules (`~/utils/shared-poll`) in the browser for a page, the one runner behind the Shared View and the
 * Overlay (`useSharedPoll`) and the live Workspace (`useWorkspacePoll`), which differ only in their request. It feeds
 * the rules the browser's events (the page mounted, the tab hidden and back, the browser online) and the request's
 * outcomes, and carries out the one action each step answers with: a wait, or a poll within its timeout. Only one poll
 * is ever on its way (the rules see to it); one that timed out, or of a page that was left, is aborted, and its late
 * answer reports nothing.
 * @param start the rules' first state
 * @param request what the poll asks, and how its outcome reads
 * @returns `state`, the rules' state after each step; `send`, for an event of the page's own; `asking`, whether a poll
 *   is on its way; and `letGo`, which aborts that poll so it reports nothing
 */
export function usePoll<T>(start: PollState, request: PollRequest<T>) {
  const state = shallowRef<PollState>(start);

  let timer: ReturnType<typeof setTimeout> | undefined;
  // The poll on its way: aborting it is how a late answer of a poll that timed out, or of a page left, is dropped.
  let current: AbortController | null = null;
  let deadline: ReturnType<typeof setTimeout> | undefined;

  function send(event: PollEvent) {
    const step = pollAfter(state.value, event);
    state.value = step.state;
    clearTimeout(timer);

    if (step.action.kind === "wait")
      timer = setTimeout(send, step.action.ms, { kind: "timer" });
    else if (step.action.kind === "poll")
      void poll(step.action.timeoutMs);
  }

  async function poll(timeoutMs: number) {
    const mine = new AbortController();
    current = mine;
    // The poll is let go of before the abort, so its own rejection finds itself replaced and reports nothing.
    // Only one poll is ever on its way, so one deadline is enough.
    deadline = setTimeout(() => {
      current = null;
      mine.abort();
      send({ kind: "timeout" });
    }, timeoutMs);

    let outcome: PollEvent;
    try {
      const data = await request.ask(mine.signal);
      if (current !== mine)
        return;
      outcome = request.answered(data);
    }
    catch (error) {
      if (current !== mine)
        return;
      outcome = request.failed(error);
    }

    clearTimeout(deadline);
    current = null;
    send(outcome);
  }

  /** Aborts the poll on its way, which then reports nothing. */
  function letGo() {
    clearTimeout(deadline);
    current?.abort();
    current = null;
  }

  function onVisibilityChange() {
    send({
      kind: document.hidden
        ? "hidden"
        : "visible",
    });
  }

  function onOnline() {
    send({ kind: "online" });
  }

  onMounted(() => {
    send({ kind: "mounted", hidden: document.hidden });
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("online", onOnline);
  });

  onUnmounted(() => {
    clearTimeout(timer);
    letGo();
    document.removeEventListener("visibilitychange", onVisibilityChange);
    window.removeEventListener("online", onOnline);
  });

  return {
    state: readonly(state),
    send,
    asking: () => current !== null,
    letGo,
  };
}
