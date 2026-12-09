import type { PollEvent, PollState } from "~/utils/shared-poll";
import { pollAfter, pollStart } from "~/utils/shared-poll";

// The live Workspace's poll (#669, spec #165 "The live Workspace"): the Shared View's poll rules (`~/utils/shared-poll`,
// unchanged) on the Workspace's own requests, the open Winnie and the Owner's Winnies, which the store asks for and
// merges (`poll`). Every 5 s, the same timeout and silent retry, no poll while the tab is hidden and one at once on
// return. A failed poll shows nothing: the Workspace has no Reconnecting banner, and its connection state is never read.
// The offline banner stays the connection's own (`connection.client.ts`), which sees the poll's requests like any other.

/** Keeps the Workspace current with the Owner's other devices. Browser only; the Workspace page calls it once. */
export function useWorkspacePoll(): void {
  const winnieStore = useWinnieStore();
  const clock = useServerClock();
  let state: PollState = pollStart(clock.now());

  let timer: ReturnType<typeof setTimeout> | undefined;
  // The poll on its way: aborting it is how a late answer of a poll that timed out, or of a page left, is dropped.
  let request: AbortController | null = null;
  let deadline: ReturnType<typeof setTimeout> | undefined;

  function send(event: PollEvent) {
    const step = pollAfter(state, event);
    state = step.state;
    clearTimeout(timer);

    if (step.action.kind === "wait")
      timer = setTimeout(send, step.action.ms, { kind: "timer" });
    else if (step.action.kind === "poll")
      void poll(step.action.timeoutMs);
  }

  async function poll(timeoutMs: number) {
    const mine = new AbortController();
    request = mine;
    // The poll is let go of before the abort, so its own rejection finds itself replaced and reports nothing. Only one
    // poll is ever on its way (the rules see to it), so one deadline is enough.
    deadline = setTimeout(() => {
      request = null;
      mine.abort();
      send({ kind: "timeout" });
    }, timeoutMs);

    let outcome: PollEvent;
    try {
      await winnieStore.poll(mine.signal);
      if (request !== mine)
        return;
      outcome = {
        kind: "answer",
        at: clock.now(),
      };
    }
    catch {
      if (request !== mine)
        return;
      // The Workspace has no Gone: a Winnie deleted elsewhere is the store's to leave, so any failure is retried.
      outcome = { kind: "failure" };
    }

    clearTimeout(deadline);
    request = null;
    send(outcome);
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
    clearTimeout(deadline);
    request?.abort();
    request = null;
    document.removeEventListener("visibilitychange", onVisibilityChange);
    window.removeEventListener("online", onOnline);
  });
}
