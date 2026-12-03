<script setup lang="ts">
import type SharedView from "~/components/shared/shared-view.vue";
import type { FreshnessLook } from "~/utils/freshness-line";
import type { SharedWinnie } from "~/utils/shared-view";
import { winnieState } from "#shared/utils/winnie-state";
import { freshnessAfter } from "~/utils/freshness-line";
import { sharedSentence } from "~/utils/live-sentences";
import { compareSnapshots } from "~/utils/snapshot-comparison";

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

// Poll the same endpoint the initial load used.
const { connection, lastGoodAt, catchingUp, previous } = useSharedPoll(route.params.slug as string, shared);
const gone = computed(() => connection.value === "gone");
useSharedTab(() => shared.value?.winnie, () => gone.value);

/** Copy link (#442): the clipboard refused and the link is selected; the sticky toast names the key to press. */
function onCopyRefused() {
  useToast().error(clipboardBlockedMessage(browserPlatform()));
}

// A Won (#439) and Complete (#440): a snapshot's Wons and a Winnie become Complete are announced in one sentence, and the one that shows first completed
// at go from empty to set plays C05 (#182). The first load has no snapshot before it, so a load or a reload of a
// Complete Winnie shows only the resting state. After the render, so the Complete card is there to unfurl.
const view = useTemplateRef<InstanceType<typeof SharedView>>("view");
const { announce } = useLiveRegion();
watch(shared, (snapshot) => {
  const before = previous.value?.winnie as SharedWinnie | undefined;
  const after = snapshot?.winnie as SharedWinnie | undefined;
  if (!before || !after)
    return;

  const comparison = compareSnapshots(before, after);
  const games = new Map(after.challenges.map(c => [c.id, c.game]));
  const sentence = sharedSentence({
    from: winnieState(before),
    to: winnieState(after),
    wonGames: comparison.wons.map(id => games.get(id)!),
    won: after.challenges.filter(c => c.status === "won").length,
    total: after.challenges.length,
  });
  if (sentence)
    announce(sentence);
  if (comparison.firstCompletion)
    view.value?.celebrate();
}, { flush: "post" });

// The freshness line (#437): from the age of the last good answer, held while the tab catches up.
const freshness = computed<FreshnessLook>(shown => freshnessAfter(shown, {
  ageMs: now.value - lastGoodAt.value,
  connection: connection.value,
  catchingUp: catchingUp.value,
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
    v-else-if="winnie"
    ref="view"
    :winnie="winnie"
    :share-url="shareUrl"
    :theme-preference="themePreference"
    :system-theme="systemTheme"
    :reduce-motion="reduceMotion"
    :device-reduces-motion="deviceReducesMotion"
    @theme="setTheme"
    @motion="setReduceMotion"
    @copy-refused="onCopyRefused"
  >
    <!-- The freshness bar of frames 17b and 17d. Copy link is in the header (#442). -->
    <template #footer>
      <SharedFreshnessLine :look="freshness" />
    </template>
  </SharedView>
</template>
