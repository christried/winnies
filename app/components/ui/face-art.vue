<script setup lang="ts">
import type { FaceArtMood } from "~/utils/face";
import { faceArtLayers, faceArtOf } from "~/utils/face";

// The features of a face (05-assets.md § Faces): the handoff's layer for a Mood, filling its box. A Face draws it on
// its disc (`UiFace`), Winniebert on his body (at left 19 %, top 30 %, 62 % wide). The accents (sweat, vein, steam, zzz,
// sparkles) loop on the engine's A04 loops, one element each as ClayFace draws them, and stand still under reduced
// motion, where `v-loop` starts nothing. Decorative always: whatever must speak is named by its component.
const props = defineProps<{
  /** The Mood to draw: a Face's, Winniebert's, or Cheer */
  mood: FaceArtMood;
}>();

const vLoop = useLoopDirective();
const layers = computed(() => faceArtLayers(faceArtOf(props.mood)));
</script>

<template>
  <!-- The layer's own `overflow="visible"`: sweat and sparkles reach past the 100 × 100 box. -->
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 100 100"
    overflow="visible"
    aria-hidden="true"
    focusable="false"
    class="block size-full select-none"
    :data-face-art="faceArtOf(mood)"
  >
    <!-- eslint-disable-next-line vue/no-v-html -- our own committed SVG files, never user input -->
    <g v-html="layers.features" />
    <!-- One group per accent, keyed by the layer, so a new Mood starts its accents' loops afresh. -->
    <!-- eslint-disable vue/no-v-html -- our own committed SVG files, never user input -->
    <g
      v-for="(accent, i) in layers.accents"
      :key="`${faceArtOf(mood)}-${i}`"
      v-loop="{ name: accent.loop, delay: accent.delay }"
      data-face-accent
      :class="accent.centred && 'origin-center transform-fill'"
      v-html="accent.markup"
    />
    <!-- eslint-enable vue/no-v-html -->
  </svg>
</template>
