import type { StateWinnie } from "../../shared/utils/winnie-state";

/**
 * The Shared View's tab title (#444, spec #432): the Workspace's formats and four states, read off the share
 * snapshot. Once per second off the surface clock, hidden tab or not, and a rename follows with the next snapshot. A
 * Gone Share Link gets the plain product title.
 *
 * @param winnie the snapshot's Winnie; each poll's answer replaces it
 * @param gone whether the Share Link is Gone
 */
export function useSharedTab(winnie: () => (StateWinnie & { name: string }) | undefined, gone: () => boolean) {
  // The page reads the clock the layout provides.
  const { now } = useSurfaceClock();
  const { brand } = useAppConfig();
  const { t } = useI18n();

  const tab = computed(() => sharedTabWinnie(winnie(), gone(), now.value));

  useHead({
    title: computed(() => tabTitle(t, tab.value, brand.name)),
  });
}
