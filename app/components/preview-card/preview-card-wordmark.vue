<script lang="ts" setup>
import { wordmarkLetters } from "~/utils/wordmark";

// The wordmark on a Preview Card (`OGCard.dc.html`'s `letters(size)`): the seven letters in Mochiy, each its own fill,
// lip and tilt, with the colours written out (`wordmarkLetters(size, "literal")`), since the card renderer reads no
// custom property. The Landing's card draws it at 128px, the Shared View's at 52px.
const props = defineProps<{
  /** The font size in px. */
  size: number;
}>();

const letters = computed(() => wordmarkLetters(props.size, "literal").map(({ ch, style }) => ({
  ch,
  style: {
    display: "flex",
    color: style.color,
    textShadow: style.textShadow,
    marginLeft: style.marginLeft,
    transform: `rotate(${style.rotate})`,
  },
})));
</script>

<template>
  <div
    :style="{
      display: 'flex',
      alignItems: 'baseline',
      fontSize: `${size}px`,
      lineHeight: 1.25,
    }"
  >
    <span
      v-for="(letter, index) in letters"
      :key="index"
      :style="letter.style"
    >{{ letter.ch }}</span>
  </div>
</template>
