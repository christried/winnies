<!-- app/components/ui/hours-stepper.vue -->
<script setup lang="ts">
// The kit's `stepper` (frames 27b and 27g, 03-components.md Part 11; #714): − and + round clay buttons, 44px, around a
// 92 × 52px well that shows the number in the display face and its unit after it ("h", „Std.“). The well is a
// spinbutton that takes a typed whole number, its arrows step by 1 and Page Up and Page Down by 5; − is off at `min`,
// + at `max`. It applies no rule: the caller takes what is asked for and keeps it within its bounds.
const props = defineProps<{
  /** The number as it stands. */
  modelValue: number;
  /** The lowest number − goes to. */
  min: number;
  /** The highest number + goes to. */
  max: number;
  /** The well's accessible name. */
  label: string;
  /** The number with its unit, as a screen reader says it: "10 h". */
  valueText: string;
  /** The unit after the number in the well. */
  unit: string;
  /** −'s accessible name. */
  fewerLabel: string;
  /** +'s accessible name. */
  moreLabel: string;
  /** Nothing takes a press or typing. */
  disabled?: boolean;
}>();

const emit = defineEmits<{
  /** A number asked for: a step, or what was typed once it is left (Enter, blur); NaN for no number. */
  "update:modelValue": [value: number];
}>();

const text = ref(String(props.modelValue));
watch(() => props.modelValue, (value) => {
  text.value = String(value);
});

/**
 * Asks for a number `delta` away, within the bounds.
 * @param delta how far, either way
 */
function step(delta: number) {
  const to = Math.min(props.max, Math.max(props.min, props.modelValue + delta));
  if (!props.disabled && to !== props.modelValue)
    emit("update:modelValue", to);
}

/** Asks for what was typed, once it differs from the number; the field shows the number again if nothing changes. */
function commit() {
  const typed = text.value.trim() === ""
    ? Number.NaN
    : Number(text.value);
  if (typed !== props.modelValue)
    emit("update:modelValue", typed);
  // What was asked may come back the same (a NaN, a number out of bounds clamped to today's): show it again.
  nextTick(() => {
    text.value = String(props.modelValue);
  });
}

const STEPS: Record<string, number> = {
  ArrowUp: 1,
  ArrowDown: -1,
  PageUp: 5,
  PageDown: -5,
};

/**
 * The spinbutton's keys: the arrows and the pages step, Enter asks for what was typed.
 * @param event the key press
 */
function onKeydown(event: KeyboardEvent) {
  const delta = STEPS[event.key];
  if (delta !== undefined) {
    event.preventDefault();
    step(delta);
  }
  else if (event.key === "Enter") {
    event.preventDefault();
    commit();
  }
}
</script>

<template>
  <span data-hours-stepper class="inline-flex flex-none items-center gap-2 [--icon-btn:44px]">
    <UiIconButton
      icon="remove"
      :label="fewerLabel"
      :disabled="disabled || modelValue <= min"
      @click="step(-1)"
    />
    <span
      class="box-border inline-flex h-[52px] w-[92px] items-stretch justify-center gap-[5px] rounded-pill bg-surface-sunken px-2.5 shadow-well has-focus-visible:shadow-[var(--shadow-well),0_0_0_var(--focus-width)_var(--color-focus)]"
      :class="disabled && 'opacity-50'"
    >
      <input
        v-model="text"
        type="text"
        inputmode="numeric"
        role="spinbutton"
        :aria-label="label"
        :aria-valuemin="min"
        :aria-valuemax="max"
        :aria-valuenow="modelValue"
        :aria-valuetext="valueText"
        :disabled="disabled"
        class="box-border h-full w-[2ch] min-w-0 appearance-none border-0 bg-transparent p-0 text-right [font-family:var(--font-display)] text-[22px] leading-none [font-weight:var(--font-weight-display)] text-text caret-focus outline-none"
        @keydown="onKeydown"
        @blur="commit"
      >
      <span aria-hidden="true" class="self-center pt-1 font-body text-[14px] leading-none font-[800] text-text-muted">{{ unit }}</span>
    </span>
    <UiIconButton
      icon="add"
      :label="moreLabel"
      :disabled="disabled || modelValue >= max"
      @click="step(1)"
    />
  </span>
</template>
