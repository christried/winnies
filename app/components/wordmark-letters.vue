<script lang="ts" setup>
import { wordmarkLetters } from "~/utils/wordmark";

// The wordmark's seven letters at a size (03-components.md `wordmark`), as live text in Mochiy: the one drawing of every
// nav, header, hero and footer wordmark (#511; the Preview Cards draw their own, for a renderer that reads no CSS). Only
// the letters: the caller makes them a link, a heading or a picture and names it "winnies", since every letter is hidden
// on its own.
// Each letter sits in its own box (`data-wordmark-letter`) whose transform is free for a drop: the hero's (S03) or a
// nav's. The inner letter carries the tilt (`rotate`) and the wave (the `wordmark` loop), so the three compose.
//
// Its motion (#511), all of it the engine's and none of it under reduced motion:
// - `drop`: the letters drop in once per page load, as the hero's do but scaled to the size and without sparkles. The
//   server renders them at rest; where motion is allowed they wait in the on-load pose (`data-pose="wordmark-drop"`,
//   main.css) until the drop takes over. Then the wave.
// - `wave`: a slow wave runs through the letters, each one 100ms after the one before. The hero sets it once its own
//   drop is over.
const props = defineProps<{
  /** The font size in px: the Workspace's nav 30, the Showcase's nav 40, hero 136, footer 32. */
  size: number;
  /** Drop in once per page load, then wave: a nav's or header's wordmark. */
  drop?: boolean;
  /** Wave now. */
  wave?: boolean;
}>();

/** The hero's size, the one the drop's heights are written for. */
const HERO_SIZE = 136;
/** How much later each letter starts the wave than the one before. */
const WAVE_STAGGER_MS = 100;

const letters = computed(() => wordmarkLetters(props.size));
const dropScale = computed(() => props.size / HERO_SIZE);

const m = useWinniesMotion();
const vLoop = useLoopDirective();
const root = useTemplateRef<HTMLElement>("root");
const dropped = ref(false);
const waving = computed(() => props.wave || dropped.value);

// Once per page load for every nav of the page load, apart from the hero's own flag: the state lives as long as the
// app, so another page without a reload does not drop again. It is only set in the browser, where `onMounted` runs.
const navDropped = useState("wordmark:nav-dropped", () => false);
onMounted(() => {
  if (!props.drop)
    return;
  if (navDropped.value || !root.value) {
    dropped.value = true;
    return;
  }
  navDropped.value = true;
  void m.wordmarkDrop([
    ...root.value.querySelectorAll<HTMLElement>("[data-wordmark-letter]"),
  ], root.value, { scale: dropScale.value, sparkles: false }).then(() => {
    dropped.value = true;
  });
});
</script>

<template>
  <span
    ref="root"
    class="inline-flex items-baseline [font-family:var(--font-display)] leading-[1.2] [font-weight:var(--font-weight-display)]"
    :data-pose="drop ? 'wordmark-drop' : undefined"
    :style="{ 'fontSize': `${size}px`, '--wordmark-drop-scale': drop ? dropScale : undefined }"
  >
    <span
      v-for="(letter, index) in letters"
      :key="index"
      data-wordmark-letter
      class="inline-block origin-bottom"
    >
      <span
        v-loop="waving && { name: 'wordmark', delay: index * WAVE_STAGGER_MS }"
        aria-hidden="true"
        class="inline-block"
        :style="letter.style"
      >{{ letter.ch }}</span>
    </span>
  </span>
</template>
