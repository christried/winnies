<!-- app/components/ui/mode-picker.vue -->
<script setup lang="ts" generic="T extends string">
import type { MaterialIconName } from "~/utils/material-icons";
import { stepIndex } from "~/utils/radiogroup";

// The kit's `mode-picker` (spec #698, frames 25a and 25b, 03-components.md Part 10): one Game Mode of a few, each a
// raised card with its mode disc, its name and its one-line rule, stacked in the dialogs and on a phone. The chosen one
// wears the running-ring outline and the check badge, as `UiChoiceTiles`; the ring is its top shadow, drawn all the way
// round, and the lip shows under it (#796, `docs/design-deviations.md`). A radiogroup: the arrows move and choose. It
// holds no state: the parent takes the value. No transition on any state. A Gauntlet's Lives, Shared or Per Challenge,
// are such tiles too (#797), on the plain sunken disc (`tone`).

/** One Game Mode of the group. */
interface ModeOption<Value> {
  /** What choosing it reports. */
  value: Value;
  /** Its disc's colours: a Game Mode's (`--mode-*-disc`, `--mode-*-ink`), or the kit's plain sunken disc. */
  tone: "standard" | "gauntlet" | "plain";
  /** Its name, which is its accessible name. */
  label: string;
  /** Its one-line rule, which describes it. */
  rule: string;
  /** The glyph on its disc. */
  icon: MaterialIconName;
}

const props = defineProps<{
  /** The mode in force. */
  modelValue: T;
  /** The modes in order. */
  options: readonly ModeOption<T>[];
  /** The group's accessible name. */
  label: string;
  /** No card takes a press. */
  disabled?: boolean;
}>();

const emit = defineEmits<{
  /** The chosen mode, on a click or an arrow key that picks another one. */
  "update:modelValue": [value: T];
}>();

const radios = useTemplateRef<HTMLElement[]>("radios");
const uid = useId();

const DISCS = {
  standard: "bg-(--mode-standard-disc) text-(--mode-standard-ink)",
  gauntlet: "bg-(--mode-gauntlet-disc) text-(--mode-gauntlet-ink)",
  plain: "bg-surface-sunken text-text",
} as const;

/**
 * Chooses a mode; the checked one does nothing.
 * @param value the mode's value
 */
function choose(value: T) {
  if (!props.disabled && value !== props.modelValue)
    emit("update:modelValue", value);
}

/**
 * Arrow keys move focus to the next or previous mode and choose it.
 * @param event the key press
 * @param index the focused mode's position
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
    data-mode-picker
    class="grid grid-cols-1 gap-3 px-0.5 pt-1.5 pb-1 max-sm:gap-2.5"
  >
    <button
      v-for="(option, index) in options"
      :key="option.value"
      ref="radios"
      type="button"
      role="radio"
      :data-mode="option.value"
      :aria-checked="modelValue === option.value ? 'true' : 'false'"
      :aria-labelledby="`${uid}-${option.value}-name`"
      :aria-describedby="`${uid}-${option.value}`"
      :aria-disabled="disabled ? 'true' : undefined"
      :tabindex="modelValue === option.value ? 0 : -1"
      class="relative box-border flex min-h-[76px] min-w-0 appearance-none items-start gap-3 rounded-[26px] border-0 bg-surface-raised px-4 py-3.5 text-left text-text focus-visible:outline-[length:var(--focus-width)] focus-visible:outline-offset-[var(--focus-offset)] focus-visible:outline-focus focus-visible:outline-solid"
      :class="[
        modelValue === option.value
          ? '[box-shadow:0_0_0_3px_var(--color-running-ring),0_4px_0_2px_var(--color-lip)]'
          : '[box-shadow:0_4px_0_-1px_var(--color-lip),inset_0_0_0_2px_var(--color-border)]',
        disabled ? 'cursor-default' : 'cursor-pointer',
      ]"
      @click="choose(option.value)"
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
      <span
        aria-hidden="true"
        class="flex size-11 flex-none items-center justify-center rounded-round"
        :class="DISCS[option.tone]"
      >
        <UiIcon
          :name="option.icon"
          fill
          :weight="600"
        />
      </span>
      <span class="flex min-w-0 flex-col gap-[3px]">
        <span
          :id="`${uid}-${option.value}-name`"
          class="[font-family:var(--font-display)] text-[17px] leading-[1.3] [font-weight:var(--font-weight-display)]"
        >{{ option.label }}</span>
        <span
          :id="`${uid}-${option.value}`"
          class="text-[13.5px] leading-[1.4] font-semibold [text-wrap:pretty] text-text-muted"
        >{{ option.rule }}</span>
      </span>
    </button>
  </div>
</template>
