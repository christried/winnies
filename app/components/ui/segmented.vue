<!-- app/components/ui/segmented.vue -->
<script setup lang="ts" generic="T extends string">
import type { MaterialIconName } from "~/utils/material-icons";
import { stepIndex } from "~/utils/theme-switch";

// The kit's segmented choice (`seg`, frames 29a and 29a-phone; #688): one of a few, side by side in a sunken well, the
// chosen one the raised control on its lip. `block` stretches it over its row, as Size and Motion have it; on a phone
// every one does. A radiogroup: the arrows move and choose, as in `UiChoiceGroup`. It holds no state: the parent takes
// the value. No transition on any state, as the theme switch.

/** One choice of the group. */
interface SegmentOption<Value> {
  /** What choosing it reports. */
  value: Value;
  /** The word it shows, which is its accessible name unless it has a `name`. */
  label: string;
  /** Its accessible name where the word is short for it, as Size's "XL" for "Extra large". */
  name?: string;
  /** A glyph before the word. */
  icon?: MaterialIconName;
}

const props = defineProps<{
  /** The choice in force. */
  modelValue: T;
  /** The choices in order. */
  options: readonly SegmentOption<T>[];
  /** The group's accessible name. */
  label: string;
  /** Over the whole row, each choice as wide as the next. */
  block?: boolean;
}>();

const emit = defineEmits<{
  /** The chosen value, on a click or an arrow key that picks another choice. */
  "update:modelValue": [value: T];
}>();

const radios = useTemplateRef<HTMLElement[]>("radios");

/**
 * Chooses a value; the checked one does nothing.
 * @param value the choice's value
 */
function choose(value: T) {
  if (value !== props.modelValue)
    emit("update:modelValue", value);
}

/**
 * Arrow keys move focus to the next or previous choice and choose it.
 * @param event the key press
 * @param index the focused choice's position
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
  <div
    role="radiogroup"
    :aria-label="label"
    data-segmented
    class="gap-1 rounded-pill bg-surface-sunken p-1 shadow-well max-sm:flex max-sm:w-full"
    :class="block ? 'flex w-full' : 'inline-flex'"
  >
    <button
      v-for="(option, index) in options"
      :key="option.value"
      ref="radios"
      type="button"
      role="radio"
      :aria-label="option.name"
      :aria-checked="modelValue === option.value ? 'true' : 'false'"
      :tabindex="modelValue === option.value ? 0 : -1"
      class="inline-flex h-10 min-w-0 flex-[1_1_0] cursor-pointer appearance-none items-center justify-center gap-1.5 rounded-pill border-0 px-4 text-[15px] leading-none [font-weight:var(--font-weight-heavy)] whitespace-nowrap text-text focus-visible:outline-[length:var(--focus-width)] focus-visible:outline-offset-1 focus-visible:outline-focus focus-visible:outline-solid max-sm:px-2"
      :class="modelValue === option.value
        ? 'bg-control shadow-[0_4px_0_-1px_var(--color-control-lip)]'
        : 'bg-transparent'"
      @click="choose(option.value)"
      @keydown="onKeydown($event, index)"
    >
      <UiIcon
        v-if="option.icon"
        :name="option.icon"
        size="sm"
      />{{ option.label }}
    </button>
  </div>
</template>
