<script setup lang="ts">
import type { ExampleScreenshots } from "~/utils/example-run";
import counterStrike2 from "~/assets/screenshots/counter-strike-2.webp";
import eldenRing from "~/assets/screenshots/elden-ring.webp";
import fallGuys from "~/assets/screenshots/fall-guys.webp";
import fallingPlatforms from "~/assets/screenshots/falling-platforms.webp";
import fortnite from "~/assets/screenshots/fortnite.webp";
import leagueOfLegends from "~/assets/screenshots/league-of-legends.webp";
import worldOfWarcraft from "~/assets/screenshots/world-of-warcraft.webp";
import { exampleScreenshotOrder, exampleScreenshotsAt } from "~/utils/example-run";

// The screenshots of real games behind the example run's Overlay (#531, spec #518), where the handoff has its CSS
// gameplay stand-in; the Overlay's own stories keep the stand-ins. They fill the box they are put in, behind the card,
// and the box's own background is the plain backdrop until the first one has loaded. The pictures are the
// maintainer's, at the Overlay source's 1920 × 1080, and belong to their publishers (`app/assets/screenshots/`).
//
// One shows at a time, for 10 seconds on the surface clock, and the next one fades in over it (`m.screenshotFade`), in
// a loop (`exampleScreenshotsAt`). Only the shown one and the next are in the page, so only they are loaded; while one
// fades in, the one it covers stays until the fade is done, and the next one is asked for after. Where the Ambient tier
// is off, under reduced motion or with the ambient motion paused, the first one stays.
//
// The order they show in is shuffled once per page load (`exampleScreenshotOrder`), so the first one differs from visit
// to visit; the list below is only where each picture sits.
const SCREENSHOTS = [
  fallGuys,
  counterStrike2,
  leagueOfLegends,
  fortnite,
  eldenRing,
  fallingPlatforms,
  worldOfWarcraft,
];

/**
 * The pictures' places in the order they show, for this page load. The slideshow mounts each time the Overlay part
 * opens, so the order is kept in the app's state, which lasts as long as the page: closing and opening the part again
 * keeps it. It is drawn at the first opening, in the browser, as the part is never in the served HTML.
 */
const order = useState<number[]>("example-screenshot-order", () => exampleScreenshotOrder(SCREENSHOTS.length, Math.random));

const m = useWinniesMotion();
const clock = useSurfaceClock();
const root = useTemplateRef<HTMLElement>("root");

/** When the slideshow started, on the surface clock: its mount. */
let start = 0;
/** The shown and the next one, by their place in the order: the first alone until the mount. */
const at = ref<ExampleScreenshots>(exampleScreenshotsAt(0, SCREENSHOTS.length, true));
/** The one a fade-in covers, while it plays. */
const covered = ref<number | null>(null);

/**
 * Reads the rule at the clock's reading.
 * @param now the clock's reading
 */
function read(now: number) {
  at.value = exampleScreenshotsAt(now - start, SCREENSHOTS.length, !m.on("amb"));
}

onMounted(() => {
  start = clock.now.value;
  read(start);
});
useBeat((_, now) => read(now));

watch(() => at.value.shown, async (shown, before) => {
  covered.value = before;
  await nextTick();
  await m.done(m.screenshotFade(root.value?.querySelector(`[data-screenshot="${shown}"]`)));
  // A fade that a later change overtook leaves the cover to that one.
  if (at.value.shown === shown)
    covered.value = null;
});

/** The pictures in the page, bottom first: the covered one, the shown one, and the next one once no fade plays. */
const pictures = computed(() => {
  const { shown, next } = at.value;
  const list = covered.value === null
    ? [shown, next]
    : [covered.value, shown];
  return [
    ...new Set(list.filter(i => i !== null)),
  ].map(i => ({
    i,
    src: SCREENSHOTS[order.value[i]!]!,
    waiting: i === next && covered.value === null,
  }));
});
</script>

<template>
  <div
    ref="root"
    aria-hidden="true"
    data-example-screenshots
    class="absolute inset-0"
  >
    <img
      v-for="picture in pictures"
      :key="picture.i"
      :src="picture.src"
      :data-screenshot="picture.i"
      :data-shown="picture.i === at.shown || undefined"
      alt=""
      decoding="async"
      draggable="false"
      class="absolute inset-0 size-full object-cover"
      :class="{ 'opacity-0': picture.waiting }"
    >
  </div>
</template>
