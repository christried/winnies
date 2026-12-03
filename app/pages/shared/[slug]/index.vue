<script setup lang="ts">
import type { SharedWinnie } from "~/utils/shared-view";

definePageMeta({ layout: "shared" });

const route = useRoute();

const shareUrl = computed(() => `${useRequestURL().origin}/shared/${route.params.slug}`);

// The page stays rendered on the server with its data (spec #432 "First load"): `lazy` lets a navigation in the
// browser go on before the answer, and the server's render still waits for it.
const { data: shared, error } = await useFetch(`/api/share/${route.params.slug}`, {
  lazy: true,
});

useHead({
  meta: [
    { name: "robots", content: "noindex, nofollow" },
  ],
});

const clock = useServerClock();
watch(shared, (value) => {
  if (value)
    clock.sync(new Date(value.serverNow).getTime());
}, { immediate: true });

const { now } = useSurfaceClock();
const { theme: themePreference, systemTheme, reduceMotion, deviceReducesMotion, setTheme, setReduceMotion } = usePreference();
useRefreshOnReturn();

// The route's inferred payload, as the one type the Shared View's parts name: JSON has turned its dates into strings.
const winnie = computed(() => shared.value?.winnie as SharedWinnie | undefined);
const isComplete = computed(() => isWinnieComplete(winnie.value?.challenges ?? []));

// Poll the same endpoint the initial load used.
const { connection, lastGoodAt } = useSharedPoll(route.params.slug as string, shared);
const gone = computed(() => connection.value === "gone");
useSharedTab(() => shared.value?.winnie, () => gone.value);

// Today's freshness text, until the freshness line's ticket (#437).
const freshness = computed(() => {
  if (connection.value === "reconnecting")
    return "Reconnecting…";

  const seconds = Math.floor((now.value - lastGoodAt.value) / 1000);

  if (seconds < 5)
    return "Updated just now";

  if (seconds < 60)
    return `Updated ${seconds}s ago`;

  return `Updated ${Math.floor(seconds / 60)}m ago`;
});
</script>

<template>
  <div v-if="error || gone" class="relative flex flex-col gap-6">
    <!-- Gone (#443, frame 17j): the Shared View's header without "View only", over the Gone card. -->
    <SharedHeader
      :theme-preference="themePreference"
      :system-theme="systemTheme"
      :reduce-motion="reduceMotion"
      :device-reduces-motion="deviceReducesMotion"
      :view-only="false"
      @theme="setTheme"
      @motion="setReduceMotion"
    />
    <SharedGone :url="shareUrl" />
  </div>

  <SharedView
    v-else-if="winnie"
    :winnie="winnie"
    :theme-preference="themePreference"
    :system-theme="systemTheme"
    :reduce-motion="reduceMotion"
    :device-reduces-motion="deviceReducesMotion"
    @theme="setTheme"
    @motion="setReduceMotion"
  >
    <!-- Today's Complete line, until Complete's ticket (#440). -->
    <template v-if="isComplete" #complete>
      <div class="flex items-center gap-2 px-4">
        <UiTablerIcon name="trophy" />
        Win-challenge complete
      </div>
    </template>

    <!-- Today's Copy link and freshness text, until their tickets (#442, #437). -->
    <template #footer>
      <footer class="flex items-center gap-2">
        <SharedCopyLink :url="shareUrl" class="flex-1" />
        <span>{{ freshness }}</span>
      </footer>
    </template>
  </SharedView>
</template>
