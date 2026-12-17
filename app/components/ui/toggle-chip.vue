<!-- app/components/ui/toggle-chip.vue -->
<script setup lang="ts">
// The kit's `gtog` (frames 27b and 27g, 03-components.md Part 11; #714): a clay pill with a 2px border that toggles,
// `aria-pressed`. Off it is the control colour; on it turns Sky (`--color-ready`), as a switch that is on, with a
// leading check, so on differs from off in more than colour. 38px tall, 44px on a phone. Hover lifts it (half of
// `--hover-lift`, none under reduced motion) and a press sinks it, CSS on the motion tokens as `UiButton`'s: only the
// lift and the sink move. On and off change at once, colours and shadows too, with no transition and no animation of
// their own (R32, as the filter chips). Its focus ring is the app's (`focus-halo`).
// Two more sizes, one step each around it, for the Genre picker's bands (spec #849, #858): `sm` 34px and 13px type,
// `lg` 42px and 15px type, the padding a step with them. On a phone none is under 44px: `sm` keeps today's phone chip
// with a step less type, `lg` is 48px. The hand-off has only `md`.
/** A chip's size: `md` is the kit's. */
type ChipSize = "sm" | "md" | "lg";

/** A size's classes. */
interface SizeClasses {
  /** Its height, padding and type. */
  box: string;
  /** Its start's padding when on. */
  on: string;
}

withDefaults(defineProps<{
  /** Whether it is on. */
  pressed: boolean;
  /** Stops focus, click and Enter or Space. */
  disabled?: boolean;
  /** Its size: `md` is the kit's. */
  size?: ChipSize;
}>(), {
  size: "md",
});

const emit = defineEmits<{
  /** A press: the parent decides what it turns. */
  toggle: [];
}>();

const SIZES = {
  sm: {
    box: "h-[34px] px-[13px] text-[13px] max-sm:h-11 max-sm:px-[15px] max-sm:text-[14px]",
    on: "pl-[9px] max-sm:pl-[11px]",
  },
  md: {
    box: "h-[38px] px-[15px] text-[14px] max-sm:h-11 max-sm:px-4 max-sm:text-[15px]",
    on: "pl-[11px] max-sm:pl-3",
  },
  lg: {
    box: "h-[42px] px-[17px] text-[15px] max-sm:h-12 max-sm:px-[18px] max-sm:text-[16px]",
    on: "pl-[13px] max-sm:pl-[14px]",
  },
} as const satisfies Record<ChipSize, SizeClasses>;
</script>

<template>
  <button
    type="button"
    :aria-pressed="pressed ? 'true' : 'false'"
    :disabled="disabled"
    class="focus-halo relative inline-flex appearance-none items-center gap-[5px] rounded-pill border-0 font-body leading-none font-[800] whitespace-nowrap [--focus-lip:2px] [transition:translate_var(--dur-hover)_var(--ease-hover)] enabled:cursor-pointer enabled:active:[translate:0_2px] disabled:opacity-45 enabled:hovering:[&:not(:active)]:[translate:0_calc(var(--hover-lift)/2)]"
    :class="[SIZES[size].box, pressed
      ? `bg-ready text-on-accent shadow-[0_3px_0_-1px_var(--color-ready-lip)] enabled:active:shadow-[0_1px_0_-1px_var(--color-ready-lip),inset_0_3px_5px_rgba(0,0,0,.18)] ${SIZES[size].on}`
      : 'bg-control text-text shadow-[0_3px_0_-1px_var(--color-control-lip),inset_0_0_0_2px_var(--color-border)] enabled:active:shadow-[0_1px_0_-1px_var(--color-control-lip),inset_0_0_0_2px_var(--color-border),inset_0_3px_5px_var(--color-well-shade)] disabled:shadow-[inset_0_0_0_2px_var(--color-border)] enabled:hovering:bg-control-hover']"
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
