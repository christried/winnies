<script setup lang="ts">
// The layout with no wrapper, padding or background: the transparency comes from the bodyAttrs below and from that
// layout having no background of its own. The page is a box the size of the browser source, and the corner card (#447)
// sits in its bottom-right corner.
definePageMeta({ layout: "overlay" });

const FIREWORK_INTERVAL_MS = 1_200;
const FIREWORK_PARTICLE_COUNT = 25;

const route = useRoute();
const slug = route.params.slug as string;
// Motion follows the device's setting only (spec #432): the Overlay has no control, and the Preference's Reduce motion
// is not its viewer's choice to make on a stream.
const { deviceReducesMotion } = usePreference();

const { data: shared, error } = await useFetch(`/api/share/${slug}`, { lazy: true });

useHead({
  meta: [
    { name: "robots", content: "noindex, nofollow" },
  ],
  htmlAttrs: {
    // Light only (#171, spec #257 § 4): OBS has no colour scheme, and the Overlay ignores the preference and the cookie.
    "data-theme": "light",
    // Device only (spec #432): the Preference's attribute, which the preference plugin writes on every page, is dropped
    // here, so CSS and the engine read the media query alone.
    "data-motion": null,
  },
  bodyAttrs: {
    // A transparent page for OBS (spec #257 § 4): bg-none clears the backdrop's gradients, bg-transparent the
    // colour the base rule's `background` shorthand sets. Utilities beat the base layer.
    class: "bg-none bg-transparent",
  },
});
// The Overlay speaks Broadcast like the Shared View (spec #257 § 5).
useDialect("broadcast");

const clock = useServerClock();
watch(shared, (value) => {
  if (value)
    clock.sync(new Date(value.serverNow).getTime());
}, { immediate: true });

useRefreshOnReturn();

const challenges = computed(() => shared.value?.winnie.challenges ?? []);
const isComplete = computed(() => isWinnieComplete(challenges.value));

// Poll the same endpoint the initial load used.
const { connection, previous } = useSharedPoll(slug, shared);
const gone = computed(() => connection.value === "gone");

// Pages of 5 in the Workspace's order, turned every 10 s (#448, #174), and the WON! stamp's queue (#449).
const { shown, rows: pageRows, pages, page, turn, fill, stamp, won } = useOverlayPaging(challenges);

// A new Won (#449, B05): every Challenge a snapshot made Won gets its stamp, one after another. The first snapshot has
// none, and after a lost connection `previous` is the last good one before the outage. A pre-flush watcher, so the
// queue holds a Won row in its slot before the snapshot renders.
watch(shared, (now) => {
  if (now)
    won(newWons(previous.value?.winnie, now.winnie));
});

// The Winnie as the card shows it: a Won counts, and makes the Winnie Complete, once its stamp is on. The Complete
// entrance (#450) follows the stamp of the Won that completed the Winnie: `stamp` back at null is its cue.
const cardWinnie = computed(() => shared.value
  ? { ...shared.value.winnie, challenges: shown.value }
  : null);
const stampGame = computed(() => challenges.value.find(c => c.id === stamp.value?.id)?.game ?? "");

// Loading (18a): only when the page has no data in the browser, and only after 200 ms. The server renders it with its
// data, so a first load never shows it.
const loading = useDelayed(computed(() => !shared.value && !error.value));

// The Overlay keeps the static default icon and gets no Winnie state (#444, spec #432).
useFavicon({ state: "not-started", seconds: null });

let fireworks: ReturnType<typeof setInterval> | undefined;

const fireworkCanvas = useTemplateRef<HTMLCanvasElement>("fireworkCanvas");

/**
 * Fireworks go brrr
 */
async function startFireworks() {
  if (fireworks || deviceReducesMotion.value)
    return;

  // The canvas only exists once the panel has rendered.
  await nextTick();

  const canvas = fireworkCanvas.value;

  if (!canvas || !isComplete.value)
    return;

  const { default: confetti } = await import("canvas-confetti");

  // resized to only the overlay, not the whole page
  const confettiBurst = confetti.create(canvas, { resize: true });

  const defaults = {
    particleCount: FIREWORK_PARTICLE_COUNT,
    startVelocity: 18,
    spread: 360,
    ticks: 60,
    scalar: 0.8,
  };

  const randomInRange = (min: number, max: number) => Math.random() * (max - min) + min;

  fireworks = setInterval(() => {
    confettiBurst({
      ...defaults,
      origin: {
        x: randomInRange(0.1, 0.3),
        y: randomInRange(0, 0.4),
      },
    });
    confettiBurst({
      ...defaults,
      origin: {
        x: randomInRange(0.7, 0.9),
        y: randomInRange(0, 0.4),
      },
    });
  }, FIREWORK_INTERVAL_MS);
}

/**
 * Stop Confetti going brr.
 */
function stopFireworks() {
  clearInterval(fireworks);
  fireworks = undefined;
}

onMounted(() => {
  watch(isComplete, (complete) => {
    if (complete)
      startFireworks();
    else
      stopFireworks();
  }, { immediate: true });
});

onUnmounted(stopFireworks);
</script>

<template>
  <div
    v-if="error || gone"
    class="fixed inset-0"
  >
    <!-- Gone (#451, frame 18h): on load and when a poll answers 404, in the card's corner; never the 404 or 500 page. -->
    <OverlayGone />
  </div>

  <div
    v-else-if="shared || loading"
    class="fixed inset-0"
  >
    <OverlayCard
      :winnie="cardWinnie"
      :rows="pageRows"
      :pages="pages"
      :page="page"
      :turn="turn"
      :fill="fill"
      :won="stamp?.id ?? null"
    >
      <!-- While Reconnecting, the offline chip and nothing else (#451, B02); it leaves on Back live. -->
      <template #chip>
        <OverlayOfflineChip v-if="connection === 'reconnecting'" />
      </template>
      <!-- Today's fireworks over the card, until the Complete moment replaces them (#450). -->
      <template #over>
        <canvas
          ref="fireworkCanvas"
          class="pointer-events-none absolute inset-0 size-full"
        />
        <!-- The WON! stamp (#449); the Complete entrance (#450) plays once the last one has left. -->
        <OverlayWonStamp
          v-if="stamp"
          :key="stamp.id"
          :game="stampGame"
          :leaving="stamp.leaving"
        />
      </template>
    </OverlayCard>
  </div>
</template>
