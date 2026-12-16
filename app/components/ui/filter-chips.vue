<!-- app/components/ui/filter-chips.vue -->
<script setup lang="ts" generic="T extends string">
import type { MaterialIconName } from "~/utils/material-icons";
import { CONTROL_EDGE } from "~/utils/clay";

// The hand-off's `filter-chips` (phone-part6.md, #725): the choice group's look (a sunken well, `--shadow-well`, 4px
// padding and gaps), but its pills are toggles (`aria-pressed`) in a `role="group"`, several on at once. First comes
// All with `apps`, then a 2 × 24px divider, then one chip per option. On: the control colour with its lip, ink text and
// `check` in place of the option's icon, so on differs from off in shape and icon, not only colour. Off: transparent,
// muted, the option's icon. All is on exactly when no option is. The pills wrap; nothing scrolls sideways. It holds no
// state: the parent decides what a press turns on. No transition and no animation on any state (R32), as the choice group.
// Minimal (spec #653, #719; frame 26d, the kit's `fchip`): no well and no divider; each chip is its own pill, 40px tall
// (44px on a phone) with a 1px edge, and on is ink-filled with the surface's colour as its text.
/** One chip of the group. */
interface FilterOption<Value> {
  /** What pressing it reports. */
  value: Value;
  /** The word it shows, which is its accessible name. */
  label: string;
  /** Its icon while off. */
  icon: MaterialIconName;
}

defineProps<{
  /** The options that are on; none on is All. */
  modelValue: readonly T[];
  /** The chips after All, in order. */
  options: readonly FilterOption<T>[];
  /** The group's accessible name. */
  label: string;
  /** All's word. */
  allLabel: string;
}>();

defineEmits<{
  /** An option's chip was pressed, on or off. */
  toggle: [value: T];
  /** All was pressed: every option off. */
  clear: [];
}>();

const CHIP = "inline-flex h-11 cursor-pointer appearance-none items-center gap-1.5 rounded-pill border-0 pr-4 pl-3 font-body text-[15px] leading-none [font-weight:var(--font-weight-heavy)] whitespace-nowrap relative focus-halo minimal:h-10 minimal:pr-3.5 minimal:pl-2.5 minimal:text-sm minimal:[font-weight:var(--font-weight-strong)] max-sm:minimal:h-11";
const ON = "bg-control text-text shadow-[0_var(--lip-sm)_0_-1px_var(--color-control-lip)] [--focus-lip:calc(var(--lip-sm)-1px)] minimal:bg-text minimal:text-surface minimal:shadow-none";
const OFF = `bg-transparent text-text-muted minimal:bg-surface minimal:text-text ${CONTROL_EDGE}`;
</script>

<template>
  <div
    role="group"
    :aria-label="label"
    class="inline-flex max-w-full flex-wrap gap-1 rounded-[26px] bg-surface-sunken p-1 shadow-well minimal:gap-2 minimal:bg-transparent minimal:p-0 minimal:shadow-none"
  >
    <button
      type="button"
      data-filter-all
      :aria-pressed="modelValue.length === 0 ? 'true' : 'false'"
      :class="[CHIP, modelValue.length === 0 ? ON : OFF]"
      @click="$emit('clear')"
    >
      <UiIcon
        :name="modelValue.length === 0 ? 'check' : 'apps'"
        :weight="modelValue.length === 0 ? 700 : 600"
        class="text-[20px]! minimal:text-[18px]!"
      />
      {{ allLabel }}
    </button>
    <span aria-hidden="true" class="mx-0.5 h-6 w-0.5 self-center rounded-[2px] bg-border minimal:hidden" />
    <button
      v-for="option in options"
      :key="option.value"
      type="button"
      :data-filter="option.value"
      :aria-pressed="modelValue.includes(option.value) ? 'true' : 'false'"
      :class="[CHIP, modelValue.includes(option.value) ? ON : OFF]"
      @click="$emit('toggle', option.value)"
    >
      <UiIcon
        :name="modelValue.includes(option.value) ? 'check' : option.icon"
        :weight="modelValue.includes(option.value) ? 700 : 600"
        class="text-[20px]! minimal:text-[18px]!"
      />
      {{ option.label }}
    </button>
  </div>
</template>
