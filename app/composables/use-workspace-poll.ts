import { pollStart } from "~/utils/shared-poll";

// The live Workspace's poll (#669, spec #165 "The live Workspace"): the Shared View's poll rules (`~/utils/shared-poll`,
// unchanged, run by `usePoll` as the Shared View's are) on the Workspace's own requests, the open Winnie and the Owner's
// Winnies, which the store asks for and merges (`poll`). Every 5 s, the same timeout and silent retry, no poll while the
// tab is hidden and one at once on return. A failed poll shows nothing: the Workspace has no Reconnecting banner, and its
// connection state is never read. The offline banner stays the connection's own (`connection.client.ts`), which sees the
// poll's requests like any other.

/** Keeps the Workspace current with the Owner's other devices. Browser only; the Workspace page calls it once. */
export function useWorkspacePoll(): void {
  const winnieStore = useWinnieStore();
  const clock = useServerClock();

  usePoll(pollStart(clock.now()), {
    ask: signal => winnieStore.poll(signal),
    answered: () => ({
      kind: "answer",
      at: clock.now(),
    }),
    // The Workspace has no Gone: a Winnie deleted elsewhere is the store's to leave, so any failure is retried.
    failed: () => ({ kind: "failure" }),
  });
}
