<!-- app/components/ui/colour-swatches.vue -->
<script setup lang="ts">
import { stepIndex } from "~/utils/radiogroup";

// The kit's colour swatches (`accs`, `acc`; frame 29a, `03-components.md` Part 9 "Colours"; #692) and the browser's own
// colour input (#829, spec #807): a row of round swatches, one of a few colours, each named for a screen reader, then
// the colour input, a round control in the colour in force inside a ring of the wheel's hues, with its name beside it.
// The chosen swatch wears a ring in the text's colour. The swatches are a radiogroup: the arrows move and choose, as in
// `UiSegmented`. The colour input opens the browser's picker, which reports a colour while it moves (`input`, to show)
// and where it is let go (to show and write); `openPicker` opens it from elsewhere, where the browser lets it. It holds no
// state: the parent takes the value.

const props = defineProps<{
  /** The colour in force, `#RRGGBB`. */
  modelValue: string;
  /** The swatches, `#RRGGBB` each. */
  colours: readonly string[];
  /** Each swatch's name, in the swatches' order, which a screen reader hears; the hex where a name is missing. */
  names?: readonly string[];
  /** The swatches' accessible name. */
  label: string;
  /** The colour input's name, beside it. */
  pickerLabel: string;
}>();

const emit = defineEmits<{
  /** A colour chosen: a swatch, or the picker let go. `#RRGGBB` in capitals. */
  "update:modelValue": [value: string];
  /** A colour while the picker moves, `#RRGGBB` in capitals. */
  "input": [value: string];
}>();

const radios = useTemplateRef<HTMLElement[]>("radios");
const picker = useTemplateRef<HTMLInputElement>("picker");

const chosen = (colour: string) => colour.toUpperCase() === props.modelValue.toUpperCase();

/**
 * Chooses a colour; the one in force does nothing.
 * @param colour `#RRGGBB`
 */
function choose(colour: string) {
  if (!chosen(colour))
    emit("update:modelValue", colour.toUpperCase());
}

/**
 * Arrow keys move focus to the next or previous swatch and choose it.
 * @param event the key press
 * @param index the focused swatch's position
 */
function onKeydown(event: KeyboardEvent, index: number) {
  const to = stepIndex(index, event.key, props.colours.length);
  const radio = to === null
    ? undefined
    : radios.value?.[to];
  if (to === null || !radio)
    return;
  event.preventDefault();
  radio.focus();
  choose(props.colours[to]!);
}

/**
 * The colour under the picker.
 * @param event the colour input's `input` or `change`
 * @returns `#RRGGBB` in capitals
 */
function picked(event: Event): string {
  return (event.target as HTMLInputElement).value.toUpperCase();
}

/** Opens the browser's picker. A browser that lets no page open it (no press just before, or no picker) leaves it. */
function openPicker() {
  try {
    picker.value?.showPicker();
  }
  catch {
    // The colour input stays in the row, to press.
  }
}

defineExpose({ openPicker });

/** The first swatch takes the Tab stop when none is chosen. */
const tabStop = computed(() => Math.max(0, props.colours.findIndex(chosen)));
</script>

<template>
  <div data-colour-swatches class="flex flex-wrap items-center gap-2.5">
    <div
      role="radiogroup"
      :aria-label="label"
      class="flex flex-wrap items-center gap-2.5"
    >
      <button
        v-for="(colour, index) in colours"
        :key="colour"
        ref="radios"
        type="button"
        role="radio"
        :aria-label="names?.[index] ?? colour"
        :aria-checked="chosen(colour) ? 'true' : 'false'"
        :tabindex="index === tabStop ? 0 : -1"
        :data-swatch="colour"
        class="size-9 cursor-pointer appearance-none rounded-full border-0 p-0 focus-visible:outline-[length:var(--focus-width)] focus-visible:outline-offset-[var(--focus-offset)] focus-visible:outline-focus focus-visible:outline-solid"
        :class="chosen(colour)
          ? '[box-shadow:0_0_0_3px_var(--color-surface-raised),0_0_0_6px_var(--color-text)]'
          : '[box-shadow:0_0_0_2px_var(--color-surface-raised),0_3px_0_1px_color-mix(in_srgb,var(--a)_60%,#000)]'"
        :style="{ '--a': colour, 'background': colour }"
        @click="choose(colour)"
        @keydown="onKeydown($event, index)"
      />
    </div>
    <label class="flex cursor-pointer items-center gap-2.5 text-sm [font-weight:var(--font-weight-heavy)] text-text">
      <span class="flex size-9 flex-none rounded-full p-[3px] [background:conic-gradient(#FF6FAE,#FFC23D,#22C55E,#00D1E0,#2F86C6,#7C3AED,#FF6FAE)]">
        <input
          ref="picker"
          type="color"
          data-colour-picker
          :value="modelValue.toLowerCase()"
          class="size-full cursor-pointer appearance-none rounded-full border-0 bg-transparent p-0 focus-visible:outline-[length:var(--focus-width)] focus-visible:outline-offset-[var(--focus-offset)] focus-visible:outline-focus focus-visible:outline-solid [&::-moz-color-swatch]:rounded-full [&::-moz-color-swatch]:border-2 [&::-moz-color-swatch]:border-solid [&::-moz-color-swatch]:border-(--color-surface-raised) [&::-webkit-color-swatch]:rounded-full [&::-webkit-color-swatch]:border-2 [&::-webkit-color-swatch]:border-solid [&::-webkit-color-swatch]:border-(--color-surface-raised) [&::-webkit-color-swatch-wrapper]:p-0"
          @input="emit('input', picked($event))"
          @change="emit('update:modelValue', picked($event))"
        >
      </span>
      <span>{{ pickerLabel }}</span>
    </label>
  </div>
</template>
