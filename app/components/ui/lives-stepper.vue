<!-- app/components/ui/lives-stepper.vue -->
<script setup lang="ts">
import { MAX_LIVES, MIN_LIVES } from "#shared/constants";

// The kit's `lives-stepper` (spec #698, frames 25a and 25b, 03-components.md Part 10): −, a field that takes typing, +.
// The buttons are 44px, the field 76px in display digits; − stops at the lowest Lives allowed (1, or the Run's floor)
// and + at 99, so only typing goes past them. A spinbutton: the arrows step too. It applies no rule: the caller checks
// what it is asked for (`livesRefusal`) and says the refusal under its row's text, which describes the field and turns
// it to the error ring. The field keeps what was typed while the caller holds it refused.
const props = defineProps<{
  /** The Lives as they stand. */
  modelValue: number;
  /** What the field shows while it holds a number the caller refused; none shows the Lives. */
  held?: number | null;
  /** The lowest − goes to: 1, or the floor of the Run under way. */
  min: number;
  /** The field's accessible name. */
  label: string;
  /** −'s accessible name. */
  fewerLabel: string;
  /** +'s accessible name. */
  moreLabel: string;
  /** The caller refused what the field holds: the error ring. */
  invalid?: boolean;
  /** The id of the refusal's message, which describes the field. */
  describedBy?: string;
  /** Nothing takes a press or typing. */
  disabled?: boolean;
}>();

const emit = defineEmits<{
  /** Lives asked for: a step of − or +, or the typed number once it is left (Enter, blur); NaN for no number. */
  "update:modelValue": [lives: number];
}>();

const lowest = computed(() => Math.max(MIN_LIVES, props.min));
const shown = computed(() => props.held ?? props.modelValue);
const text = ref(String(shown.value));
watch(shown, (lives) => {
  text.value = Number.isNaN(lives)
    ? ""
    : String(lives);
});

/**
 * Asks for Lives one step away, within the bounds.
 * @param delta −1 for −, 1 for +
 */
function step(delta: 1 | -1) {
  const from = Number.isNaN(shown.value)
    ? props.modelValue
    : shown.value;
  const to = Math.min(MAX_LIVES, Math.max(lowest.value, from + delta));
  if (!props.disabled && to !== from)
    emit("update:modelValue", to);
}

/** Asks for what was typed, once it differs from what the field shows. */
function commit() {
  const typed = text.value.trim() === ""
    ? Number.NaN
    : Number(text.value);
  if (!Object.is(typed, shown.value))
    emit("update:modelValue", typed);
}

/**
 * The spinbutton's keys: the arrows step, Enter asks for what was typed.
 * @param event the key press
 */
function onKeydown(event: KeyboardEvent) {
  if (event.key === "ArrowUp" || event.key === "ArrowDown") {
    event.preventDefault();
    step(event.key === "ArrowUp"
      ? 1
      : -1);
  }
  else if (event.key === "Enter") {
    event.preventDefault();
    commit();
  }
}
</script>

<template>
  <span data-lives-stepper class="inline-flex flex-none items-center gap-2 [--icon-btn:44px]">
    <UiIconButton
      icon="remove"
      :label="fewerLabel"
      :disabled="disabled || shown <= lowest"
      @click="step(-1)"
    />
    <input
      v-model="text"
      type="text"
      inputmode="numeric"
      role="spinbutton"
      :aria-label="label"
      :aria-valuemin="lowest"
      :aria-valuemax="MAX_LIVES"
      :aria-valuenow="Number.isNaN(shown) ? undefined : shown"
      :aria-invalid="invalid ? 'true' : undefined"
      :aria-describedby="describedBy"
      :disabled="disabled"
      class="box-border h-12 w-[76px] min-w-0 appearance-none rounded-pill border-0 bg-surface-sunken px-2.5 text-center [font-family:var(--font-display)] text-[20px] leading-none [font-weight:var(--font-weight-display)] text-text caret-focus shadow-well outline-none focus-visible:shadow-[var(--shadow-well),0_0_0_var(--focus-width)_var(--color-focus)] focus-visible:outline-[length:var(--focus-width)] focus-visible:outline-transparent focus-visible:outline-solid disabled:opacity-50 aria-invalid:shadow-[var(--shadow-well),0_0_0_var(--focus-width)_var(--color-danger)] aria-invalid:focus-visible:shadow-[var(--shadow-well),0_0_0_var(--focus-width)_var(--color-danger)]"
      @keydown="onKeydown"
      @blur="commit"
    >
    <UiIconButton
      icon="add"
      :label="moreLabel"
      :disabled="disabled || shown >= MAX_LIVES"
      @click="step(1)"
    />
  </span>
</template>
