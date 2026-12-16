<script setup lang="ts">
// The state mark (the kit's `smark`, spec #653, 03-components.md Part 15): in Minimal it takes the Face's slot in a row,
// as Minimal renders no Faces. A 24px glyph only where a state needs one: `timer` for Running, in the running text
// colour, and `check_circle` for Won, in the Won text colour; otherwise the slot stays empty and keeps its width. It
// only shows: the row says its state in words.

defineProps<{
  /** The state it marks; none leaves the slot empty */
  state?: "running" | "won";
}>();
</script>

<template>
  <span
    data-state-mark
    :data-state="state"
    aria-hidden="true"
    class="inline-flex size-6 flex-none items-center justify-center text-text-muted"
    :class="{ 'text-running-text': state === 'running', 'text-won-text': state === 'won' }"
  >
    <UiIcon
      v-if="state"
      :name="state === 'running' ? 'timer' : 'check_circle'"
      fill
      style="font-size: 24px"
    />
  </span>
</template>
