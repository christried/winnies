import type { FetchError } from "ofetch";
import type { FirstLoad, PollEvent, PollSnapshots, PollState } from "~/utils/shared-poll";
import { pollAfter, pollStart, snapshotsAfter } from "~/utils/shared-poll";

// The one poll behind the Shared View and the Overlay (#433, spec #432 "The poll"). Every rule is in
// `~/utils/shared-poll`: this file only feeds it the browser's events and the requests' outcomes, and carries out the
// one action each step answers with.

/** What the poll reads of the first load's error: its HTTP status, if it got one. */
export interface FirstLoadError {
  statusCode?: number;
}

/**
 * How a first load ended, from its error: only a 404 is Gone.
 *
 * @param error the first load's error, if it has one
 * @returns what the poll's rules start from
 */
function firstLoad(error: FirstLoadError | null | undefined): FirstLoad {
  if (!error)
    return "data";
  return error.statusCode === 404
    ? "not-found"
    : "failed";
}

/**
 * Keeps a surface of a Share Link current by polling the endpoint its first load used. A first load that failed is the
 * poll's first failure: the poll retries it by its rules and brings the page its first snapshot, with no reload.
 *
 * @param code the share code of the Winnie being watched
 * @param snapshot the page's data, as the first load left it; each good answer replaces it
 * @param error the first load's error: a 404 is Gone, any other a failure
 * @returns `snapshot`, the current one; `previous`, the one before the last good answer (after Back live the last good
 *   one before the outage), undefined until the first; `connection` (live, reconnecting or gone); `lastGoodAt` and
 *   `backLiveAt`, the times of the last good answer and of the last Back live, in the server clock's milliseconds;
 *   `catchingUp`, from the tab's hiding until the poll it asks on return answers or fails; and `retryNow`
 */
export function useSharedPoll<T>(code: string, snapshot: Ref<T | undefined>, error: Ref<FirstLoadError | null | undefined>) {
  const clock = useServerClock();
  const state = shallowRef<PollState>(pollStart(clock.now(), firstLoad(error.value)));
  // The page's first load is the current snapshot until a poll answers; only the rules' `snapshotsAfter` moves them.
  let snapshots: PollSnapshots<T | undefined> = { snapshot: snapshot.value, previous: undefined };
  const previous = shallowRef<T | undefined>();

  let timer: ReturnType<typeof setTimeout> | undefined;
  // The poll on its way: aborting it is how a late answer of a poll that timed out, or of a page left, is dropped.
  let request: AbortController | null = null;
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
    request = mine;
    // The poll is let go of before the abort, so its own rejection finds itself replaced and reports nothing.
    // Only one poll is ever on its way (the rules see to it), so one deadline is enough.
    deadline = setTimeout(() => {
      request = null;
      mine.abort();
      send({ kind: "timeout" });
    }, timeoutMs);

    let outcome: PollEvent;
    try {
      // No retry of ofetch's own: when a failed poll is asked again is the rules' call.
      const data = await $fetch<T>(`/api/share/${code}`, { signal: mine.signal, retry: 0 }) as T;
      if (request !== mine)
        return;

      const answer = {
        kind: "answer" as const,
        at: clock.now(),
        data,
      };
      snapshots = snapshotsAfter(snapshots, answer);
      // `previous` first, so whoever watches `snapshot` finds the pair complete.
      previous.value = snapshots.previous;
      snapshot.value = snapshots.snapshot;
      outcome = answer;
    }
    catch (error) {
      if (request !== mine)
        return;

      outcome = (error as FetchError).statusCode === 404
        ? { kind: "not-found" }
        : { kind: "failure" };
    }

    clearTimeout(deadline);
    request = null;
    send(outcome);
  }

  // A first load still on its way when the page was set up (a navigation in the browser) ends later. While a poll is
  // on its way its own outcome speaks, except for a 404, which ends everything.
  watch(error, (value) => {
    const load = firstLoad(value);
    if (load === "not-found") {
      clearTimeout(deadline);
      request?.abort();
      request = null;
      send({ kind: "not-found" });
    }
    else if (load === "failed" && !request) {
      send({ kind: "failure" });
    }
  });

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
    clearTimeout(deadline);
    request?.abort();
    request = null;
    document.removeEventListener("visibilitychange", onVisibilityChange);
    window.removeEventListener("online", onOnline);
  });

  return {
    snapshot,
    previous,
    connection: computed(() => state.value.connection),
    lastGoodAt: computed(() => state.value.lastGoodAt),
    backLiveAt: computed(() => state.value.backLiveAt),
    catchingUp: computed(() => state.value.catchingUp),
    retryNow: () => send({ kind: "retry-now" }),
  };
}
