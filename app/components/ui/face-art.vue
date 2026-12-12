<script setup lang="ts">
import type { AccentOrigin, FaceArtMood } from "~/utils/face";
import { faceArtLayers, faceArtOf } from "~/utils/face";

// The features of a face (05-assets.md § Faces): the handoff's layer for a Mood, filling its box. A Face draws it on
// its disc (`UiFace`), Winniebert on his body (at left 19 %, top 30 %, 62 % wide). The accents (sweat, vein, steam, zzz,
// sparkles, Glum's tear) loop on the engine's A04 loops, one element each as ClayFace draws them, and stand still under
// reduced motion, where `v-loop` starts nothing. Glum's tear stands still on the Overlay too (04-motion-and-sound.md
// Part 14), and while Winniebert's give-up moment wells it in (`stillTear`). Decorative always: whatever must speak is
// named by its component.
const props = defineProps<{
  /** The Mood to draw: a Face's, Winniebert's, or Cheer */
  mood: FaceArtMood;
  /** Glum's tear stands still: its `well` loop does not start */
  stillTear?: boolean;
}>();

// Where an accent scales or turns from (`faceArtLayers`): the face's corner needs no class.
const ORIGIN_CLASSES: Record<AccentOrigin, string> = {
  corner: "",
  centre: "origin-center transform-fill",
  top: "origin-top transform-fill",
};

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
      v-loop="!(stillTear && accent.loop === 'well') && { name: accent.loop, delay: accent.delay }"
      data-face-accent
      :class="ORIGIN_CLASSES[accent.origin]"
      v-html="accent.markup"
    />
    <!-- eslint-enable vue/no-v-html -->
  </svg>
</template>
