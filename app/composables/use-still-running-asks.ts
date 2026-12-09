/**
 * Whether the Workspace asks Still running? of the shown Winnie now (#622): the rule (`asksStillRunning`) on the
 * surface clock. Its dialog follows it, and What's new lets it go first (#631).
 * @returns true while the question is asked
 */
export function useStillRunningAsks() {
  const { currentWinnie } = storeToRefs(useWinnieStore());
  const clock = useSurfaceClock();
  return computed(() => currentWinnie.value !== null && asksStillRunning(currentWinnie.value, clock.now.value));
}
