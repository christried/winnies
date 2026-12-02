<script lang="ts" setup>
import type { TabTitleWinnie } from "~/utils/tab-title";

// First, before the await below: a provide after an await is lost.
const root = useTemplateRef<HTMLElement>("root");
const clock = provideSurfaceClock();
provideWinniesMotion({ root, interval: clock.interval });

const { toasts, dismiss } = useToast();
const winnieStore = useWinnieStore();
const { currentWinnie } = storeToRefs(winnieStore);
const user = useCurrentUser();

// "callOnce" runs this during SSR only to avoid mismatches while hydrating
if (user.value)
  await callOnce("winnies:init", () => winnieStore.init());

// A layout cannot inject the clock it provides, so it reads its own.
const { now } = clock;
const { brand } = useAppConfig();
const { appVersion } = useRuntimeConfig().public;
// The selected Winnie as the tab shows it (#426): title and favicon, once per second off the clock, hidden or not.
const tab = computed<TabTitleWinnie | null>(() => {
  const winnie = currentWinnie.value;
  if (!winnie)
    return null;

  const total = { accumulatedSeconds: winnie.totalAccumulatedSeconds, runningSince: winnie.totalRunningSince };
  return {
    name: winnie.name,
    state: winnieState(total, winnieStore.isComplete),
    totalSeconds: elapsedSeconds(total, now.value),
  };
});
useHead({
  title: computed(() => tabTitle(tab.value, brand.name)),
});

const { motionReduced } = usePreference();
useFavicon(() => ({
  state: faviconState(tab.value?.state ?? null, motionReduced.value),
  seconds: tab.value?.totalSeconds ?? null,
}));
</script>

<template>
  <div ref="root" class="min-h-dvh">
    <div class="mx-auto flex max-w-270 flex-col gap-2 p-4">
      <slot />
      <AppFooter :version="appVersion" />
    </div>
    <ParticleLayer />
    <LiveRegion />
    <UiToastStack :toasts="toasts" @dismiss="dismiss" />
  </div>
</template>
