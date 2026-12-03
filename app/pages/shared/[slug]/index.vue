<script setup lang="ts">
import type { FreshnessLook } from "~/utils/freshness-line";
import type { SharedWinnie } from "~/utils/shared-view";
import SharedReconnectBanner from "~/components/shared/shared-reconnect-banner.vue";
import { freshnessAfter } from "~/utils/freshness-line";
import { reconnectBanner } from "~/utils/reconnect-banner";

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
const { connection, lastGoodAt, backLiveAt, catchingUp, retryNow } = useSharedPoll(route.params.slug as string, shared);
const gone = computed(() => connection.value === "gone");
useSharedTab(() => shared.value?.winnie, () => gone.value);

// Reconnecting and Back live (#441): the banner, the muted content, and the snapshot held until Back live has left.
const bannerEl = useTemplateRef<InstanceType<typeof SharedReconnectBanner>>("bannerRef");
const { phase, missed, shown } = useReconnectBanner({
  winnie: () => winnie.value,
  connection: () => connection.value,
  backLiveAt: () => backLiveAt.value,
  banner: () => bannerEl.value?.pill ?? null,
});
const banner = computed(() => phase.value && reconnectBanner(phase.value, lastGoodAt.value, now.value));

// The freshness line (#437): from the age of the last good answer, held while the tab catches up.
const freshness = computed<FreshnessLook>(shown => freshnessAfter(shown, {
  ageMs: now.value - lastGoodAt.value,
  connection: connection.value,
  catchingUp: catchingUp.value,
  backLive: phase.value === "back-live"
    ? { missed: missed.value }
    : null,
}));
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
    v-else-if="shown"
    :winnie="shown"
    :muted="phase === 'reconnecting'"
    :theme-preference="themePreference"
    :system-theme="systemTheme"
    :reduce-motion="reduceMotion"
    :device-reduces-motion="deviceReducesMotion"
    @theme="setTheme"
    @motion="setReduceMotion"
  >
    <template v-if="banner" #banner>
      <SharedReconnectBanner
        ref="bannerRef"
        :look="banner"
        @retry="retryNow"
      />
    </template>

    <!-- Today's Complete line, until Complete's ticket (#440). -->
    <template v-if="isComplete" #complete>
      <div class="flex items-center gap-2 px-4">
        <UiTablerIcon name="trophy" />
        Win-challenge complete
      </div>
    </template>

    <!-- The freshness bar of frames 17b and 17d; today's Copy link in it until its ticket (#442). -->
    <template #footer>
      <SharedFreshnessLine :look="freshness">
        <SharedCopyLink :url="shareUrl" class="min-w-0 flex-1" />
      </SharedFreshnessLine>
    </template>
  </SharedView>
</template>
