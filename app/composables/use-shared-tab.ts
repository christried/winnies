import type { StateWinnie } from "../../shared/utils/winnie-state";

/**
 * The Shared View's tab title and favicon (#444, spec #432): the Workspace's formats and four states, read off the
 * share snapshot. Once per second off the surface clock, hidden tab or not, and a rename follows with the next
 * snapshot. A Gone Share Link gets the plain product title and the Not started icon. Reduce motion stops the ring.
 *
 * @param winnie the snapshot's Winnie; each poll's answer replaces it
 * @param gone whether the Share Link is Gone
 */
export function useSharedTab(winnie: () => (StateWinnie & { name: string }) | undefined, gone: () => boolean) {
  // The page reads the clock the layout provides.
  const { now } = useSurfaceClock();
  const { brand } = useAppConfig();
  const { motionReduced } = usePreference();

  const tab = computed(() => sharedTabWinnie(winnie(), gone(), now.value));

  useHead({
    title: computed(() => tabTitle(tab.value, brand.name)),
  });
  useFavicon(() => ({
    state: faviconState(tab.value?.state ?? null, motionReduced.value),
    seconds: tab.value?.totalSeconds ?? null,
  }));
}
