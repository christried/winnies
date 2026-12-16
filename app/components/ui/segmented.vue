<!-- app/components/ui/segmented.vue -->
<script setup lang="ts" generic="T extends string">
import type { MaterialIconName } from "~/utils/material-icons";
import { CONTROL_EDGE } from "~/utils/clay";
import { stepIndex } from "~/utils/radiogroup";

// The kit's segmented choice (`seg`, frames 29a and 29a-phone; #688): one of a few, side by side in a sunken well, the
// chosen one the raised control on its lip. `block` stretches it over its row, as Size and Motion have it; on a phone
// every one does. A radiogroup: the arrows move and choose, as in `UiChoiceGroup`. It holds no state: the parent takes
// the value. No transition on any state, as the theme switch.
// Surprise me's quick picks (`seg--picks`, frames 27b and 27g; #714) give each choice a `detail` under its word ("6 h"),
// 52px tall, three over the row (#795; the frames' 2 × 2 `seg--grid` held four). On a phone they keep 44px and their
// padding shrinks, and a word too long for its third of a narrow row wraps rather than leave it. Their value can be
// none of the choices: then none is on, and the first takes the Tab.
// `fit` sizes each choice to its words (#834): on a phone the group takes the row, its choices grow from their words to
// fill each line and wrap where the row ends, in a well with the segmented links' corners (`admin-segment-links.vue`).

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
  /** A muted second line under the word, which the accessible name takes in: a quick pick's hours (#714). */
  detail?: string;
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
  /**
   * Each choice as wide as its words rather than as the widest, and choices that do not fit the row wrap to the next
   * line: the admin panel's filters, whose words differ in length (spec #808 story 7, #834).
   */
  fit?: boolean;
  /** No choice takes a press. */
  disabled?: boolean;
}>();

const emit = defineEmits<{
  /** The chosen value, on a click or an arrow key that picks another choice. */
  "update:modelValue": [value: T];
}>();

const radios = useTemplateRef<HTMLElement[]>("radios");

// The choice that takes the Tab: the one on, or the first while none is.
const tabStop = computed(() => Math.max(0, props.options.findIndex(option => option.value === props.modelValue)));

/**
 * Chooses a value; the checked one does nothing.
 * @param value the choice's value
 */
function choose(value: T) {
  if (value !== props.modelValue && !props.disabled)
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
    class="gap-1 bg-surface-sunken p-1 shadow-well max-sm:flex max-sm:w-full"
    :class="[
      block ? 'flex w-full' : 'inline-flex',
      fit ? 'max-w-full flex-wrap rounded-[25px]' : 'rounded-pill',
    ]"
  >
    <button
      v-for="(option, index) in options"
      :key="option.value"
      ref="radios"
      type="button"
      role="radio"
      :aria-label="option.name"
      :aria-checked="modelValue === option.value ? 'true' : 'false'"
      :tabindex="index === tabStop ? 0 : -1"
      :disabled="disabled"
      class="inline-flex cursor-pointer appearance-none items-center justify-center gap-1.5 rounded-pill border-0 px-4 text-[15px] leading-none [font-weight:var(--font-weight-heavy)] whitespace-nowrap text-text focus-visible:outline-[length:var(--focus-width)] focus-visible:outline-offset-1 focus-visible:outline-focus focus-visible:outline-solid disabled:cursor-not-allowed disabled:opacity-45"
      :class="[
        modelValue === option.value
          ? `bg-control shadow-[0_4px_0_-1px_var(--color-control-lip)] ${CONTROL_EDGE} minimal:[--focus-lip:0px]`
          : 'bg-transparent',
        fit ? 'flex-[1_0_auto]' : 'min-w-0 flex-[1_1_0]',
        option.detail ? 'h-[52px] flex-col gap-1 max-sm:h-auto max-sm:min-h-11 max-sm:gap-0.5 max-sm:px-1 max-sm:py-1 max-sm:text-center max-sm:whitespace-normal' : 'h-10 max-sm:px-2',
      ]"
      @click="choose(option.value)"
      @keydown="onKeydown($event, index)"
    >
      <UiIcon
        v-if="option.icon"
        :name="option.icon"
        size="sm"
      />{{ option.label }}<span
        v-if="option.detail"
        class="font-body text-[13px] leading-none font-bold text-text-muted"
      >{{ option.detail }}</span>
    </button>
  </div>
</template>
