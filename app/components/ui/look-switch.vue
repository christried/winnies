<script setup lang="ts">
import type { Look } from "~~/shared/constants";
import type { MessageKey } from "~/utils/translate";
import { LOOKS } from "~~/shared/constants";
import { PILL_RADIO } from "~/utils/clay";
import { stepIndex } from "~/utils/radiogroup";
import { winniebertPicture } from "~/utils/winniebert-picture";

// The Look radiogroup (spec #653, frame 26h, the kit's `cog`): Kawaii and Minimal over the cog's whole width, each with a
// tiny picture of its Look before its word. The theme switch's look, and in Minimal the kit's `seg`: the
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

// Each Look's picture (#822, spec #806 stories 14 to 16): Winniebert tiny with his headband for Kawaii, his static Locked
// in picture as the Preview Card draws it (`winniebertPicture`), and Material Symbols' outlined circle for Minimal. They are
// decorative, and the word beside them names the radio. Winniebert's colours are fixed and never themed; the circle takes
// the radio's ink. Its ids are this switch's own: a page may hold two (the Overlay's settings, popover and page).
const WINNIEBERT = winniebertPicture("locked-in", 18, `winniebert-${useId()}`).markup;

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
        ? PILL_RADIO.on
        : PILL_RADIO.off"
      @click="choose(look)"
      @keydown="onKeydown($event, index)"
    >
      <span
        aria-hidden="true"
        :data-look-picture="look"
        class="inline-flex h-[26px] w-[26px] flex-none items-center justify-center"
      >
        <!-- eslint-disable-next-line vue/no-v-html -- our own drawing (`winniebertPicture`), never user input -->
        <span
          v-if="look === 'kawaii'"
          class="inline-flex"
          v-html="WINNIEBERT"
        />
        <UiIcon
          v-else
          name="radio_button_unchecked"
          size="sm"
        />
      </span>{{ $t(LABELS[look]) }}
    </button>
  </div>
</template>
