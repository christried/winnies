import type { ChallengeRow } from "~/stores/winnies";

/** What a Counter shows before a change: put back when the change cannot be saved. */
type CounterShown = Pick<ChallengeRow, "count" | "status">;

/**
 * Sends counter changes once the clicking stops, never one request per click. The row changes at once; a change the
 * server did not take is rolled back to what the row showed before it (#401: offline, nothing is queued).
 * @param challengeId The challenge whose count is being written.
 * @returns `schedule` to queue a value, and `flush` to send it immediately.
 */
export function useCounterPersist(challengeId: string) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let queued: number | null = null;
  // What the row showed before the first change not yet sent
  let before: CounterShown | null = null;
  // The clicks not yet sent are this device's write already: the live Workspace's poll shows nothing over them (#669).
  let unsent: (() => void) | null = null;

  /** Sends the queued value now, if any, and reconciles the row with the server. */
  async function flush() {
    clearTimeout(timer);
    const sent = unsent;
    unsent = null;

    if (queued === null) {
      sent?.();
      return;
    }

    const count = queued;
    const rollback = before;
    queued = null;
    before = null;

    try {
      const updatedChallenge = await $fetch(`/api/challenges/${challengeId}/counter`, {
        method: "PATCH",
        body: { op: "set", count },
      });

      // The server may have clamped won the challenge so return values may be different.
      useWinnieStore().replaceChallenge(updatedChallenge);
    }
    catch (error) {
      const store = useWinnieStore();
      const row = store.currentWinnie?.challenges.find(challenge => challenge.id === challengeId);
      if (row && rollback) {
        store.replaceChallenge({
          ...row,
          ...rollback,
        });
      }
      toastApiError(error);

      // Without network a refresh fails too; with it, the server's row wins over the rollback.
      if (!isNetworkFailure(error))
        await store.refreshCurrentWinnie().catch(() => {});
    }
    finally {
      sent?.();
    }
  }

  /**
   * Queues a value and schedules the flush - resetting the schedule on repeated calls.
   * @param count The absolute count to persist once the clicking stops.
   * @param shown What the row showed before this change; the first of a burst is what a failure rolls back to.
   */
  function schedule(count: number, shown: CounterShown) {
    queued = count;
    before ??= { count: shown.count, status: shown.status };
    unsent ??= useWinnieStore().writeSent();
    clearTimeout(timer);
    timer = setTimeout(flush, 400);
  }

  // Without this, a fast click then a tab-close loses the change, thanks Clanker
  onScopeDispose(flush);

  return { schedule, flush };
}
