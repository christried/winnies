import type { FetchError } from "ofetch";
import type { FirstLoad, PollSnapshots } from "~/utils/shared-poll";
import { pollStart, snapshotsAfter } from "~/utils/shared-poll";

// The one poll behind the Shared View and the Overlay (#433, spec #432 "The poll"). Every rule is in
// `~/utils/shared-poll`, and `usePoll` runs them in the browser, as it does the live Workspace's: this file only asks the
// Share Link's endpoint and reads its answers and failures.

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
 * @param path the endpoint the first load asked (`shareSnapshotPath`): the Shared View's or the Overlay's
 * @param snapshot the page's data, as the first load left it; each good answer replaces it
 * @param error the first load's error: a 404 is Gone, any other a failure
 * @returns `snapshot`, the current one; `previous`, the one before the last good answer (after Back live the last good
 *   one before the outage), undefined until the first; `connection` (live, reconnecting or gone); `lastGoodAt` and
 *   `backLiveAt`, the times of the last good answer and of the last Back live, in the server clock's milliseconds;
 *   `catchingUp`, from the tab's hiding until the poll it asks on return answers or fails; and `retryNow`
 */
export function useSharedPoll<T>(path: string, snapshot: Ref<T | undefined>, error: Ref<FirstLoadError | null | undefined>) {
  const clock = useServerClock();
  // The page's first load is the current snapshot until a poll answers; only the rules' `snapshotsAfter` moves them.
  let snapshots: PollSnapshots<T | undefined> = { snapshot: snapshot.value, previous: undefined };
  const previous = shallowRef<T | undefined>();

  const { state, send, asking, letGo } = usePoll(pollStart(clock.now(), firstLoad(error.value)), {
    // No retry of ofetch's own: when a failed poll is asked again is the rules' call.
    ask: signal => $fetch<T>(path, { signal, retry: 0 }) as Promise<T>,
    answered(data) {
      const answer = {
        kind: "answer" as const,
        at: clock.now(),
        data,
      };
      snapshots = snapshotsAfter(snapshots, answer);
      // `previous` first, so whoever watches `snapshot` finds the pair complete.
      previous.value = snapshots.previous;
      snapshot.value = snapshots.snapshot;
      return answer;
    },
    failed: error => (error as FetchError).statusCode === 404
      ? { kind: "not-found" }
      : { kind: "failure" },
  });

  // A first load still on its way when the page was set up (a navigation in the browser) ends later. While a poll is
  // on its way its own outcome speaks, except for a 404, which ends everything.
  watch(error, (value) => {
    const load = firstLoad(value);
    if (load === "not-found") {
      letGo();
      send({ kind: "not-found" });
    }
    else if (load === "failed" && !asking()) {
      send({ kind: "failure" });
    }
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
