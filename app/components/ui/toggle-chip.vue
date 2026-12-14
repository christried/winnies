<!-- app/components/ui/toggle-chip.vue -->
<script setup lang="ts">
// The kit's `gtog` (frames 27b and 27g, 03-components.md Part 11; #714): a clay pill with a 2px border that toggles,
// `aria-pressed`. Off it is the control colour; on it turns Sky (`--color-ready`), as a switch that is on, with a
// leading check, so on differs from off in more than colour. 38px tall, 44px on a phone. Hover lifts it (half of
// `--hover-lift`, none under reduced motion) and a press sinks it, CSS on the motion tokens as `UiButton`'s: only the
// lift and the sink move. On and off change at once, colours and shadows too, with no transition and no animation of
// their own (R32, as the filter chips). Its focus ring is the app's (`focus-halo`).
defineProps<{
  /** Whether it is on. */
  pressed: boolean;
  /** Stops focus, click and Enter or Space. */
  disabled?: boolean;
}>();

const emit = defineEmits<{
  /** A press: the parent decides what it turns. */
  toggle: [];
}>();
</script>

<template>
  <button
    type="button"
    :aria-pressed="pressed ? 'true' : 'false'"
    :disabled="disabled"
    class="focus-halo relative inline-flex h-[38px] appearance-none items-center gap-[5px] rounded-pill border-0 px-[15px] font-body text-[14px] leading-none font-[800] whitespace-nowrap [--focus-lip:2px] [transition:translate_var(--dur-hover)_var(--ease-hover)] enabled:cursor-pointer enabled:active:[translate:0_2px] disabled:opacity-45 max-sm:h-11 max-sm:px-4 max-sm:text-[15px] enabled:hovering:[&:not(:active)]:[translate:0_calc(var(--hover-lift)/2)]"
    :class="pressed
      ? 'bg-ready pl-[11px] text-on-accent shadow-[0_3px_0_-1px_var(--color-ready-lip)] enabled:active:shadow-[0_1px_0_-1px_var(--color-ready-lip),inset_0_3px_5px_rgba(0,0,0,.18)] max-sm:pl-3'
      : 'bg-control text-text shadow-[0_3px_0_-1px_var(--color-control-lip),inset_0_0_0_2px_var(--color-border)] enabled:active:shadow-[0_1px_0_-1px_var(--color-control-lip),inset_0_0_0_2px_var(--color-border),inset_0_3px_5px_var(--color-well-shade)] disabled:shadow-[inset_0_0_0_2px_var(--color-border)] enabled:hovering:bg-control-hover'"
    @click="emit('toggle')"
  >
    <UiIcon
      v-if="pressed"
      name="check"
      size="sm"
      :weight="700"
      class="-ml-1"
    />
    <slot />
  </button>
</template>
