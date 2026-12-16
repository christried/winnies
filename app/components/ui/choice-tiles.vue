<!-- app/components/ui/choice-tiles.vue -->
<script setup lang="ts" generic="T extends string">
import { stepIndex } from "~/utils/radiogroup";

// The kit's choice tiles (`tiles` of `opt`, frame 29a; #690): one of a few, three to a row, each a raised tile with a
// picture, its name and an optional line under it. The chosen one wears a 3px running-ring outline and a check badge. A
// radiogroup: the arrows move and choose, as in `UiSegmented`. It holds no state: the parent takes the value. The
// picture is the caller's, in the `picture` slot, given the option. No transition on any state, as the segmented choice.
// A press of a tile (a click, Enter or Space), chosen or not, is also reported as such, apart from the arrows' choice:
// the Own palette opens the colour picker on it (#829).

/** One choice of the group. */
interface TileOption<Value> {
  /** What choosing it reports. */
  value: Value;
  /** Its name under the picture, which is its accessible name. */
  label: string;
  /** A line under the name. */
  sub?: string;
}

/** What the picture slot is given. */
interface TileSlotProps<Value> {
  /** The tile's choice */
  option: TileOption<Value>;
}

const props = defineProps<{
  /** The choice in force. */
  modelValue: T;
  /** The choices in order. */
  options: readonly TileOption<T>[];
  /** The group's accessible name. */
  label: string;
}>();

const emit = defineEmits<{
  /** The chosen value, on a click or an arrow key that picks another choice. */
  "update:modelValue": [value: T];
  /** A tile pressed, chosen already or not: a click, Enter or Space, never an arrow key. */
  "press": [value: T];
}>();

defineSlots<{
  /** The tile's picture, above its name. */
  picture?: (props: TileSlotProps<T>) => unknown;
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
 * A press of a tile chooses it, and is reported as a press.
 * @param value the tile's value
 */
function press(value: T) {
  choose(value);
  emit("press", value);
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
    data-choice-tiles
    class="grid grid-cols-3 gap-3 px-0.5 pt-1.5 pb-1"
  >
    <button
      v-for="(option, index) in options"
      :key="option.value"
      ref="radios"
      type="button"
      role="radio"
      :aria-checked="modelValue === option.value ? 'true' : 'false'"
      :tabindex="modelValue === option.value ? 0 : -1"
      class="relative box-border flex min-w-0 cursor-pointer appearance-none flex-col gap-2 rounded-[22px] border-0 bg-surface-raised px-2 pt-2 pb-2.5 text-center text-[13.5px] leading-[1.25] [font-weight:var(--font-weight-heavy)] text-text focus-visible:outline-[length:var(--focus-width)] focus-visible:outline-offset-[var(--focus-offset)] focus-visible:outline-focus focus-visible:outline-solid minimal:rounded-xl"
      :class="modelValue === option.value
        ? '[box-shadow:0_4px_0_-1px_var(--color-lip),0_0_0_3px_var(--color-running-ring)] minimal:[box-shadow:0_0_0_2px_var(--color-running-ring)]'
        : '[box-shadow:0_4px_0_-1px_var(--color-lip),inset_0_0_0_2px_var(--color-border)] minimal:[box-shadow:inset_0_0_0_1px_var(--color-border)]'"
      @click="press(option.value)"
      @keydown="onKeydown($event, index)"
    >
      <span
        v-if="modelValue === option.value"
        aria-hidden="true"
        class="absolute -top-2 -right-2 z-1 flex size-[26px] items-center justify-center rounded-round bg-running-ring text-on-accent [box-shadow:0_0_0_3px_var(--color-surface)]"
      >
        <UiIcon
          name="check"
          fill
          :weight="600"
          style="font-size: 18px"
        />
      </span>
      <slot
        name="picture"
        :option="option"
      />
      <span>{{ option.label }}</span>
      <span
        v-if="option.sub"
        class="text-xs leading-[1.2] font-semibold text-text-muted"
      >{{ option.sub }}</span>
    </button>
  </div>
</template>
