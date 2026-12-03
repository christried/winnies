<script setup lang="ts">
// The layout with no wrapper, padding or background: the transparency comes from the bodyAttrs below and from that
// layout having no background of its own. The page is a box the size of the browser source, and the corner card (#447)
// sits in its bottom-right corner.
definePageMeta({ layout: "overlay" });

// CONFIG (user can config this later, surely)
const CHALLENGES_PER_PAGE = 5;
const PAGE_ROTATION_MS = 10_000;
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

const challenges = computed(() => sortChallenges(shared.value?.winnie.challenges ?? []));
const isComplete = computed(() => isWinnieComplete(challenges.value));

// Poll the same endpoint the initial load used.
const { connection } = useSharedPoll(slug, shared);
const gone = computed(() => connection.value === "gone");

const pages = computed(() => {
  const slides: (typeof challenges.value)[] = [];

  for (let index = 0; index < challenges.value.length; index += CHALLENGES_PER_PAGE)
    slides.push(challenges.value.slice(index, index + CHALLENGES_PER_PAGE));

  return slides;
});

const pageIndex = ref(0);

watch(() => pages.value.length, (count) => {
  if (pageIndex.value >= count)
    pageIndex.value = 0;
});

let slideRotation: ReturnType<typeof setInterval> | undefined;

onMounted(() => {
  slideRotation = setInterval(() => {
    if (pages.value.length > 1)
      pageIndex.value = (pageIndex.value + 1) % pages.value.length;
  }, PAGE_ROTATION_MS);
});

onUnmounted(() => clearInterval(slideRotation));

// The rows of the page on show.
const challengeRows = computed(() => pages.value[pageIndex.value] ?? pages.value[0] ?? []);

// Loading (18a): only when the page has no data in the browser, and only after 200 ms. The server renders it with its
// data, so a first load never shows it.
const loading = useDelayed(computed(() => !shared.value && !error.value));

const totalIsRunning = computed(() => shared.value?.winnie.totalRunningSince != null);

// Today's three still icons until this surface gets the Winnie state's (#176); the ring does not tick here.
useFavicon(() => ({
  state: isComplete.value
    ? "complete"
    : totalIsRunning.value
      ? "running"
      : "not-started",
  seconds: null,
}));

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
    class="w-90 rounded-lg p-4 text-center font-bold"
  >
    This Winnie doesn't exist (anymore).
    <br>
    ¯_(ツ)_/¯
  </div>

  <div
    v-else-if="shared || loading"
    class="fixed inset-0"
  >
    <OverlayCard
      :winnie="shared?.winnie ?? null"
      :rows="challengeRows"
      :pages="pages.length"
      :page="pageIndex"
    >
      <!-- Today's fireworks over the card, until the Complete moment replaces them (#450). -->
      <template #over>
        <canvas
          ref="fireworkCanvas"
          class="pointer-events-none absolute inset-0 size-full"
        />
      </template>
    </OverlayCard>
  </div>
</template>
