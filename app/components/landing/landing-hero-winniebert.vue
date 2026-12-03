<script lang="ts" setup>
// The hero's Winniebert (frame 19a, the prototype's `data-par="0.5"` block): 320px, Locked in with the headband, over a
// soft drop shadow, in the middle of the hero's art column. At rest and decorative for now; Boop Winniebert (#468)
// makes it the button.
</script>

<template>
  <div class="absolute top-1/2 left-1/2 -mt-[150px] -ml-[160px]">
    <span
      aria-hidden="true"
      class="absolute inset-x-[30px] -bottom-10 h-10 rounded-[50%] bg-(--color-drop) blur-[6px]"
    />
    <UiWinniebert
      mood="locked-in"
      :size="320"
      class="relative"
    />
  </div>
</template>
