<script setup lang="ts">
import type { Language } from "~~/shared/constants";
import { LANGUAGE_OPTIONS } from "~/utils/language-options";
import { stepIndex } from "~/utils/theme-switch";

// The language radiogroup (spec #483): English and Deutsch, each named in itself and marked with its own `lang`, so
// that everyone finds theirs and a screen reader says it right whatever the page speaks. The theme switch's look
// (03-components.md, `theme-switch`) without icons: the hand-off draws the language as a menu row (frame 08c), not as
// a control of its own. It holds no state: the parent takes the value.
const props = defineProps<{
  /** The language in force. The parent holds it: the switch only emits. */
  modelValue: Language;
  /** The group's accessible name, in the page's language. */
  label: string;
}>();

const emit = defineEmits<{
  /** The chosen language, on a click or an arrow key that picks another radio. */
  "update:modelValue": [value: Language];
}>();

const radios = useTemplateRef<HTMLElement[]>("radios");

/**
 * Chooses a radio; the checked one does nothing.
 * @param value the radio's language
 */
function choose(value: Language) {
  if (value !== props.modelValue)
    emit("update:modelValue", value);
}

/**
 * Arrow keys move focus to the next or previous radio and choose it.
 * @param event the key press
 * @param index the focused radio's position
 */
function onKeydown(event: KeyboardEvent, index: number) {
  const to = stepIndex(index, event.key, LANGUAGE_OPTIONS.length);
  const radio = to === null
    ? undefined
    : radios.value?.[to];
  if (to === null || !radio)
    return;
  event.preventDefault();
  radio.focus();
  choose(LANGUAGE_OPTIONS[to]!.value);
}
</script>

<template>
  <!-- No transition and no animation on any state (R32), as the theme switch. -->
  <div
    role="radiogroup"
    :aria-label="label"
    class="inline-flex gap-1 rounded-pill bg-surface-sunken p-1 shadow-well"
  >
    <button
      v-for="(option, index) in LANGUAGE_OPTIONS"
      :key="option.value"
      ref="radios"
      type="button"
      role="radio"
      :lang="option.value"
      :aria-checked="modelValue === option.value ? 'true' : 'false'"
      :tabindex="modelValue === option.value ? 0 : -1"
      class="focus-halo relative inline-flex h-[42px] cursor-pointer appearance-none items-center rounded-pill border-0 px-3.5 text-xs leading-none [font-weight:var(--font-weight-heavy)] whitespace-nowrap"
      :class="modelValue === option.value
        ? 'bg-control text-text shadow-[0_var(--lip-sm)_0_-1px_var(--color-control-lip)] [--focus-lip:calc(var(--lip-sm)-1px)] minimal:shadow-[inset_0_0_0_1px_var(--color-control-lip)] minimal:[--focus-lip:0px]'
        : 'bg-transparent text-text-muted'"
      @click="choose(option.value)"
      @keydown="onKeydown($event, index)"
    >
      {{ option.name }}
    </button>
  </div>
</template>
