<script setup lang="ts">
import type { Look } from "~~/shared/constants";
import type { MessageKey } from "~/utils/translate";
import { LOOKS } from "~~/shared/constants";
import { stepIndex } from "~/utils/theme-switch";

// The Look radiogroup (spec #653, frame 26h, the kit's `cog`): Kawaii and Minimal over the cog's whole width, each with a
// tiny picture of its Look (`look-mini`) before its word. The theme switch's look, and in Minimal the kit's `seg`: the
// chosen one carries a 1px ring instead of a lip. It holds no state: the parent takes the value.
const props = defineProps<{
  /** The Look chosen. The parent holds it: the switch only emits. */
  modelValue: Look;
  /** The id of a line that describes the group: the Showcase pages' "This page stays Kawaii." */
  describedBy?: string;
}>();

const emit = defineEmits<{
  /** The chosen Look, on a click or an arrow key that picks another radio. */
  "update:modelValue": [value: Look];
}>();

const LABELS = {
  kawaii: "settings.look.kawaii",
  minimal: "settings.look.minimal",
} as const satisfies Record<Look, MessageKey>;

// The kit's specimens, a picture of each Look whatever the page's: fixed colours, never themed (`look-mini--kawaii`,
// `look-mini--minimal`). Kawaii's polka dots on pink with a Bubblegum edge; Minimal's two lines on warm grey.
const PICTURES = {
  kawaii: "bg-[radial-gradient(#FFCADD_22%,transparent_24%)_0_0/8px_8px,#FFE3EC] shadow-[inset_0_0_0_1.5px_#FF6FAE]",
  minimal: "bg-[linear-gradient(#FFFFFF_0_0)_4px_4px/18px_3px_no-repeat,linear-gradient(#E3E0DC_0_0)_4px_10px/12px_3px_no-repeat,#F6F5F3] shadow-[inset_0_0_0_1.5px_#8C8580]",
} as const satisfies Record<Look, string>;

const radios = useTemplateRef<HTMLElement[]>("radios");

/**
 * Chooses a radio; the checked one does nothing.
 * @param value the radio's Look
 */
function choose(value: Look) {
  if (value !== props.modelValue)
    emit("update:modelValue", value);
}

/**
 * Arrow keys move focus to the next or previous radio and choose it.
 * @param event the key press
 * @param index the focused radio's position
 */
function onKeydown(event: KeyboardEvent, index: number) {
  const to = stepIndex(index, event.key, LOOKS.length);
  const radio = to === null
    ? undefined
    : radios.value?.[to];
  if (to === null || !radio)
    return;
  event.preventDefault();
  radio.focus();
  choose(LOOKS[to]!);
}
</script>

<template>
  <!-- No transition and no animation on any state (R32), as the theme switch. -->
  <div
    role="radiogroup"
    :aria-label="$t('settings.look.label')"
    :aria-describedby="describedBy"
    class="flex w-full gap-1 rounded-pill bg-surface-sunken p-1 shadow-well"
  >
    <button
      v-for="(look, index) in LOOKS"
      :key="look"
      ref="radios"
      type="button"
      role="radio"
      :aria-checked="modelValue === look ? 'true' : 'false'"
      :tabindex="modelValue === look ? 0 : -1"
      class="focus-halo relative inline-flex h-[42px] min-w-0 flex-[1_1_0] cursor-pointer appearance-none items-center justify-center gap-2 rounded-pill border-0 px-3.5 text-xs leading-none [font-weight:var(--font-weight-heavy)] whitespace-nowrap"
      :class="modelValue === look
        ? 'bg-control text-text shadow-[0_var(--lip-sm)_0_-1px_var(--color-control-lip)] [--focus-lip:calc(var(--lip-sm)-1px)] minimal:shadow-[inset_0_0_0_1px_var(--color-control-lip)] minimal:[--focus-lip:0px]'
        : 'bg-transparent text-text-muted'"
      @click="choose(look)"
      @keydown="onKeydown($event, index)"
    >
      <span
        aria-hidden="true"
        class="inline-block h-[18px] w-[26px] flex-none rounded-[5px]"
        :class="PICTURES[look]"
      />{{ $t(LABELS[look]) }}
    </button>
  </div>
</template>
