<script lang="ts" setup>
import type { ThemePreference } from "~~/shared/constants";
import type { ResolvedTheme } from "~/utils/theme-switch";
import { THEME_OPTIONS } from "~/utils/theme-switch";

// The theme popover (#397; #171's closed-up form, #186 item 7, #326 decision 2): an icon button that shows the current
// theme's icon and is named after it ("Theme: Dark") opens R2's three-way theme switch in a popover, with the Reduce motion
// switch below it. The popover stays open after a pick; it closes on a press outside, on Esc (the focus back on the
// button), when the focus leaves it, and on a page change through `close()`, which the container calls. It only draws
// and reports: its caller holds `usePreference()`, so a story renders it without the Nuxt app.
const props = defineProps<{
  /** The theme preference in force. */
  preference: ThemePreference;
  /** What the system prefers, the theme "Match system" resolves to. */
  systemTheme: ResolvedTheme;
  /** The Preference's Reduce motion, without the device's. */
  reduceMotion: boolean;
  /** The device asks for reduced motion: the switch then shows on and locked. */
  deviceReducesMotion: boolean;
}>();

const emit = defineEmits<{
  /** A theme was chosen; sent when the page should swap to it, at the end of the wipe. */
  change: [preference: ThemePreference];
  /** Reduce motion was flipped. */
  motion: [reduceMotion: boolean];
}>();

const popover = useTemplateRef("popover");
const hintId = useId();

// The radio picked last, until the preference takes it: the wipe plays first and the page swaps at its end, but the
// radio and the button show the choice at once.
const picked = ref<ThemePreference | null>(null);
const shown = computed(() => picked.value ?? props.preference);
watch(() => props.preference, (value) => {
  if (value === picked.value)
    picked.value = null;
});

const option = computed(() => THEME_OPTIONS.find(o => o.value === shown.value)!);

/**
 * The wipe's end (or a swap at once): the page takes the radio picked last. A function prop of the switch, so it still
 * reaches this component when the popover has closed meanwhile.
 */
function swap() {
  if (picked.value && picked.value !== props.preference)
    emit("change", picked.value);
}

/** Closes the popover and leaves the focus where it is: a page change. */
function close() {
  popover.value?.close({ focusTrigger: false });
}

defineExpose({
  /** Closes the popover; the focus stays where it is. */
  close,
});
</script>

<template>
  <UiPopover
    ref="popover"
    role="group"
    label="Theme"
    close-on-focus-out
    initial-focus="[role=radio][aria-checked=true]"
  >
    <template #trigger="{ trigger }">
      <UiIconButton
        v-bind="trigger"
        variant="ghost"
        :icon="option.icon"
        :label="`Theme: ${option.label}`"
      />
    </template>

    <div class="flex w-max max-w-full flex-col gap-4 p-4">
      <UiThemeSwitch
        :model-value="shown"
        :system-theme="systemTheme"
        :swap="swap"
        @update:model-value="value => picked = value"
      />

      <div class="flex flex-col gap-1.5 px-1.5">
        <div class="flex items-center justify-between gap-4">
          <span aria-hidden="true" class="text-sm [font-weight:var(--font-weight-heavy)]">Reduce motion</span>
          <UiSwitch
            :model-value="reduceMotion || deviceReducesMotion"
            label="Reduce motion"
            :disabled="deviceReducesMotion"
            :aria-describedby="deviceReducesMotion ? hintId : undefined"
            @update:model-value="value => emit('motion', value)"
          />
        </div>
        <p
          v-if="deviceReducesMotion"
          :id="hintId"
          class="m-0 max-w-64 text-[13px] font-semibold text-pretty text-text-muted"
        >
          Your device asks for reduced motion.
        </p>
      </div>
    </div>
  </UiPopover>
</template>
