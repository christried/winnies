<!-- app/components/ui/colour-swatches.vue -->
<script setup lang="ts">
import { stepIndex } from "~/utils/theme-switch";

// The kit's accent swatches and hex field (`accs`, `acc`, `hex`; frame 29a, `03-components.md` Part 9 "Colours"; #692):
// a row of round swatches, one of a few colours, each named for a screen reader, then a field for any colour as `#RRGGBB` with a dot of it. The chosen
// swatch wears a ring in the text's colour. The swatches are a radiogroup: the arrows move and choose, as in
// `UiSegmented`. The field reports a colour when it is let go (Enter or leaving it) and is a whole hex colour; anything
// else says how to write one and reports nothing. It holds no state but what is typed: the parent takes the value, and a
// new value puts it in the field.

const props = defineProps<{
  /** The colour in force, `#RRGGBB`. */
  modelValue: string;
  /** The swatches, `#RRGGBB` each. */
  colours: readonly string[];
  /** Each swatch's name, in the swatches' order, which a screen reader hears; the hex where a name is missing. */
  names?: readonly string[];
  /** The swatches' accessible name. */
  label: string;
  /** The field's accessible name. */
  fieldLabel: string;
  /** What the field says under it when what is typed is no colour. */
  invalid: string;
}>();

const emit = defineEmits<{
  /** A colour chosen or typed, `#RRGGBB` in capitals. */
  "update:modelValue": [value: string];
}>();

const HEX = /^#?([0-9a-f]{6})$/i;

const radios = useTemplateRef<HTMLElement[]>("radios");
const typed = ref(props.modelValue);
const error = ref<string>();
watch(() => props.modelValue, (value) => {
  typed.value = value;
  error.value = undefined;
});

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

/** The field let go: a whole colour is chosen, anything else says how to write one. */
function letGo() {
  const hex = HEX.exec(String(typed.value ?? "").trim())?.[1];
  if (!hex) {
    error.value = props.invalid;
    return;
  }
  error.value = undefined;
  typed.value = `#${hex.toUpperCase()}`;
  choose(typed.value);
}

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
    <div class="flex items-center gap-2.5">
      <span
        aria-hidden="true"
        data-swatch-dot
        class="size-8 flex-none rounded-full [box-shadow:inset_0_0_0_2px_var(--color-border)]"
        :style="{ background: modelValue }"
      />
      <UiTextInput
        v-model="typed"
        :label="fieldLabel"
        hide-label
        variant="inline"
        :maxlength="7"
        :error="error"
        class="w-36 font-mono"
        spellcheck="false"
        autocomplete="off"
        @keydown.enter.prevent="letGo"
        @blur="letGo"
      />
    </div>
  </div>
</template>
