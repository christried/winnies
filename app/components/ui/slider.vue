<!-- app/components/ui/slider.vue -->
<script setup lang="ts">
// The kit's slider (`slider`, frames 29a and 29a-phone; #688): its name above, a sunken track with the accent's fill
// and a clay thumb, the value beside it in the display face, and the two ends under it. The thumb is 44px on a phone.
// The control is the browser's range input, drawn over the track and unseen, so the pointer, the keyboard and a screen
// reader all have it; the picture follows its value. While it is dragged it reports `input`, for a preview that follows
// at once; it reports the value it was let go at (or each step of a key) as `update:modelValue`, which the caller saves.
// It holds no state of its own beyond the drag: a new `modelValue` (a save gone back) moves it back.
const props = withDefaults(defineProps<{
  /** The value in force. */
  modelValue: number;
  /** The lowest value. */
  min: number;
  /** The highest value. */
  max: number;
  /** The steps it moves in from the lowest, 1 by default: the Overlay's width moves in tens (#827). */
  step?: number;
  /** Its name, shown above it. */
  label: string;
  /** Its name for a screen reader only, where a heading above it says it already (the Overlay's Size group, #827). */
  hideLabel?: boolean;
  /** The value as shown beside it and at its ends, "10 s"; the number by default. */
  format?: (value: number) => string;
  /** The value as a screen reader says it, "10 seconds"; what is shown by default. */
  spoken?: (value: number) => string;
  /** Out of reach, as the Opacity under Transparent (#692): dimmed to the kit's .45, no drag, no key. */
  disabled?: boolean;
}>(), {
  step: 1,
  hideLabel: false,
  format: (value: number) => String(value),
  spoken: undefined,
  disabled: false,
});

const emit = defineEmits<{
  /** The value it was let go at, or a key's step. */
  "update:modelValue": [value: number];
  /** The value while it is dragged. */
  "input": [value: number];
}>();

const labelId = useId();
const live = ref(props.modelValue);
watch(() => props.modelValue, (value) => {
  live.value = value;
});

/** Where the value sits along the track, in percent. */
const at = computed(() => `${((live.value - props.min) / (props.max - props.min)) * 100}%`);
const valueText = computed(() => (props.spoken ?? props.format)(live.value));

/**
 * The value under the drag.
 * @param event the range input's `input`
 */
function dragged(event: Event) {
  live.value = Number((event.target as HTMLInputElement).value);
  emit("input", live.value);
}

/**
 * The value it was let go at. Always reported: the browser fires `change` only when the value moved, and the caller may
 * have taken each `input` as its `modelValue` already (the Overlay settings' preview, #827), so a check against it would
 * never save a drag.
 * @param event the range input's `change`
 */
function letGo(event: Event) {
  live.value = Number((event.target as HTMLInputElement).value);
  emit("update:modelValue", live.value);
}
</script>

<template>
  <div
    data-slider
    class="flex flex-col gap-1.5 [--thumb:32px] max-sm:[--thumb:44px]"
    :class="disabled && 'opacity-45'"
  >
    <span
      :id="labelId"
      :class="hideLabel && 'sr-only'"
      class="text-base leading-[1.3] [font-weight:var(--font-weight-heavy)] text-text"
    >{{ label }}</span>
    <div class="flex min-h-11 items-center gap-3.5">
      <div class="relative h-11 min-w-0 flex-1">
        <input
          type="range"
          :min="min"
          :max="max"
          :step="step"
          :value="live"
          :aria-labelledby="labelId"
          :aria-valuetext="valueText"
          :disabled="disabled"
          class="peer absolute inset-y-0 left-[calc(var(--thumb)/-2)] m-0 h-full w-[calc(100%+var(--thumb))] cursor-pointer appearance-none bg-transparent opacity-0 disabled:cursor-not-allowed [&::-moz-range-thumb]:size-(--thumb) [&::-moz-range-thumb]:border-0 [&::-webkit-slider-thumb]:size-(--thumb) [&::-webkit-slider-thumb]:appearance-none"
          @input="dragged"
          @change="letGo"
        >
        <span
          aria-hidden="true"
          class="pointer-events-none absolute inset-x-0 top-1/2 -mt-[7px] h-3.5 rounded-pill bg-surface-sunken shadow-well minimal:-mt-[3px] minimal:h-1.5"
        >
          <span class="absolute inset-y-0 left-0 rounded-[inherit] bg-accent" :style="{ width: at }" />
        </span>
        <span
          aria-hidden="true"
          data-slider-thumb
          class="pointer-events-none absolute top-1/2 -mt-[calc(var(--thumb)/2)] -ml-[calc(var(--thumb)/2)] size-(--thumb) rounded-full bg-control [box-shadow:0_0_0_2px_var(--color-control-lip),0_4px_0_0_var(--color-control-lip)] peer-focus-visible:outline-[length:var(--focus-width)] peer-focus-visible:outline-offset-[var(--focus-offset)] peer-focus-visible:outline-focus peer-focus-visible:outline-solid minimal:[box-shadow:0_0_0_1px_var(--color-control-lip),0_1px_3px_var(--color-drop-strong)]"
          :style="{ left: at }"
        />
      </div>
      <span
        aria-hidden="true"
        data-slider-value
        class="min-w-16 flex-none text-right font-display text-[17px] leading-none [font-weight:var(--font-weight-display)] text-text"
      >{{ format(live) }}</span>
    </div>
    <div aria-hidden="true" class="flex justify-between pr-[92px] pl-0.5 text-[12.5px] leading-none font-bold text-text-muted">
      <span>{{ format(min) }}</span>
      <span>{{ format(max) }}</span>
    </div>
  </div>
</template>
