<script lang="ts" setup>
// A numbered callout of frame 19a: the butter disc whose number ties a part of a picture to its line in the legend or the
// steps beside it. Decorative, since the list it points at is a real ordered list.
withDefaults(defineProps<{
  /** The number. */
  n: number;
  /** The disc's diameter in px: 26 on a picture and in a legend, 40 beside a step. */
  size?: 26 | 40;
}>(), { size: 26 });
</script>

<template>
  <span
    aria-hidden="true"
    class="flex flex-none items-center justify-center rounded-round bg-complete font-display [font-weight:var(--font-weight-display)] text-on-accent"
    :class="size === 40
      ? 'size-10 text-[17px]/none shadow-[0_4px_0_-1px_var(--color-complete-lip)]'
      : 'size-[26px] text-[13px]/none shadow-[0_3px_0_-1px_var(--color-complete-lip)]'"
  >{{ n }}</span>
</template>
