<!-- app/components/ui/choice-group.vue -->
<script setup lang="ts" generic="T extends string">
import { stepIndex } from "~/utils/theme-switch";

// A radiogroup of a few named choices (#614): the theme switch's look (03-components.md, `theme-switch`) without its
// icons and its reveal, for any list of choices, as the language switch is for the languages. The hand-off draws no
// such control on its own (`docs/design-deviations.md`). It holds no state: the parent takes the value. The pills wrap
// where the row is too narrow for them.
/** One choice of the group. */
interface ChoiceOption<Value> {
  /** What choosing it reports. */
  value: Value;
  /** The word it shows, which is its accessible name. */
  label: string;
}

const props = defineProps<{
  /** The choice in force. The parent holds it: the group only emits. */
  modelValue: T;
  /** The choices in order, each with the word it shows, which is its accessible name. */
  options: readonly ChoiceOption<T>[];
  /** The group's accessible name. */
  label: string;
  /** Nothing can be chosen for now, e.g. while a choice is being saved: the radios stay focusable and say so. */
  disabled?: boolean;
}>();

const emit = defineEmits<{
  /** The chosen value, on a click or an arrow key that picks another radio. */
  "update:modelValue": [value: T];
}>();

const radios = useTemplateRef<HTMLElement[]>("radios");

/**
 * Chooses a radio; the checked one does nothing, and nor does any while the group is disabled.
 * @param value the radio's value
 */
function choose(value: T) {
  if (!props.disabled && value !== props.modelValue)
    emit("update:modelValue", value);
}

/**
 * Arrow keys move focus to the next or previous radio and choose it.
 * @param event the key press
 * @param index the focused radio's position
 */
function onKeydown(event: KeyboardEvent, index: number) {
  const to = stepIndex(index, event.key, props.options.length);
  const radio = to === null
    ? undefined
    : radios.value?.[to];
  if (to === null || !radio)
    return;
  event.preventDefault();
  radio.focus();
  choose(props.options[to]!.value);
}
</script>

<template>
  <!-- No transition and no animation on any state (R32), as the theme switch. -->
  <div
    role="radiogroup"
    :aria-label="label"
    :aria-disabled="disabled ? 'true' : undefined"
    class="inline-flex flex-wrap gap-1 rounded-[25px] bg-surface-sunken p-1 shadow-well"
  >
    <button
      v-for="(option, index) in options"
      :key="option.value"
      ref="radios"
      type="button"
      role="radio"
      :aria-checked="modelValue === option.value ? 'true' : 'false'"
      :aria-disabled="disabled ? 'true' : undefined"
      :tabindex="modelValue === option.value ? 0 : -1"
      class="inline-flex h-[42px] appearance-none items-center rounded-pill border-0 px-3.5 text-xs leading-none [font-weight:var(--font-weight-heavy)] whitespace-nowrap focus-visible:outline-[length:var(--focus-width)] focus-visible:outline-offset-1 focus-visible:outline-focus focus-visible:outline-solid"
      :class="[
        modelValue === option.value
          ? 'bg-control text-text shadow-[0_var(--lip-sm)_0_-1px_var(--color-control-lip)]'
          : 'bg-transparent text-text-muted',
        disabled ? 'cursor-default' : 'cursor-pointer',
      ]"
      @click="choose(option.value)"
      @keydown="onKeydown($event, index)"
    >
      {{ option.label }}
    </button>
  </div>
</template>
