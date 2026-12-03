<script lang="ts" setup>
import { wordmarkLetters } from "~/utils/wordmark";

// The wordmark's seven letters at a size (03-components.md `wordmark`), as live text in Mochiy. Only the letters: the
// caller makes them a link, a heading or a picture and names it "winnies", since every letter is hidden on its own.
// Each letter sits in its own box (`data-wordmark-letter`) whose transform is free for a motion such as the hero's drop
// (S03): the tilt is the inner letter's `rotate`.
const props = defineProps<{
  /** The font size in px: the Showcase's nav 40, hero 136, footer 32. */
  size: number;
}>();

const letters = computed(() => wordmarkLetters(props.size));
</script>

<template>
  <span
    class="inline-flex items-baseline [font-family:var(--font-display)] leading-[1.2] [font-weight:var(--font-weight-display)]"
    :style="{ fontSize: `${size}px` }"
  >
    <span
      v-for="(letter, index) in letters"
      :key="index"
      data-wordmark-letter
      class="inline-block origin-bottom"
    >
      <span
        aria-hidden="true"
        class="inline-block"
        :style="letter.style"
      >{{ letter.ch }}</span>
    </span>
  </span>
</template>
