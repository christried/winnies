<!-- app/components/ui/link-button.vue -->
<script setup lang="ts">
// A button that reads as a link inside a sentence (WW's locked add row, "start a new Winnie"): the sentence's own font,
// the accent text colour, underlined. For an action in running text; a standalone action is `UiButton`.

defineEmits<{
  /** The link was pressed. */
  click: [event: MouseEvent];
}>();
</script>

<template>
  <button
    type="button"
    class="cursor-pointer appearance-none rounded-xs border-0 bg-transparent p-0 text-text-accent underline underline-offset-3 [font:inherit] focus-visible:outline-[length:var(--focus-width)] focus-visible:outline-offset-[var(--focus-offset)] focus-visible:outline-focus focus-visible:outline-solid"
    @click="$emit('click', $event)"
  >
    <slot />
  </button>
</template>
