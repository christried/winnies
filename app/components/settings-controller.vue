<script lang="ts" setup>
import type { Language, Look, ThemePreference } from "~~/shared/constants";
import type { ResolvedTheme } from "~/utils/theme-switch";

// The settings controller (spec #483; the theme popover of #397, #171, #186 item 7 and #326 decision 2 before it): a cog
// named "Settings" opens a popover with the Preference's four groups: R2's three-way theme switch, the Look (spec #653,
// frame 26h: Kawaii or Minimal, right under the theme), the Reduce motion switch and the language, each language named
// in itself. On a Showcase page (`showcase`) the Look carries an ⓘ that says the page stays Kawaii, tied to its group: the
// choice is saved, and the page does not change, as the Showcase layout holds Kawaii. The popover stays open after a pick, also while the page
// changes language around it; it closes on a press outside, on Esc (the focus back on the button), when the focus
// leaves it, and on a page change through `close()`, which the container calls. It only draws and reports: its caller
// holds `usePreference()`, so a component test renders it without the Nuxt app. The hand-off has Language in the account menu
// (frame 08c): the cog is a deliberate difference (`docs/design-deviations.md`), so that signed-out people have it too.
const props = defineProps<{
  /** The theme preference in force. */
  preference: ThemePreference;
  /** What the system prefers, the theme System resolves to. */
  systemTheme: ResolvedTheme;
  /** The Preference's Reduce motion, without the device's. */
  reduceMotion: boolean;
  /** The device asks for reduced motion: the switch then shows on and locked. */
  deviceReducesMotion: boolean;
  /** The language the page speaks. */
  language: Language;
  /** The Look chosen: the Preference's, also on a page that holds a Look of its own. */
  look: Look;
  /** On a Showcase page, which stays Kawaii: the Look says so in an ⓘ beside its word. */
  showcase?: boolean;
  /** The cog is 44px below 640px, as the Shared View's header has its controls on a phone (#672). */
  phoneSize?: boolean;
}>();

const emit = defineEmits<{
  /** A theme was chosen; sent when the page should swap to it, inside the reveal. */
  change: [preference: ThemePreference];
  /** Reduce motion was flipped. */
  motion: [reduceMotion: boolean];
  /** A language was chosen. */
  language: [language: Language];
  /** A Look was chosen. */
  look: [look: Look];
}>();

const popover = useTemplateRef("popover");
const hintId = useId();
const lookNoteId = useId();

// The radio picked last, until the preference takes it: the reveal swaps the page a frame later, but the radio shows
// the choice at once.
const picked = ref<ThemePreference | null>(null);
const shown = computed(() => picked.value ?? props.preference);
watch(() => props.preference, (value) => {
  if (value === picked.value)
    picked.value = null;
});

/**
 * The reveal's swap (or a swap at once): the page takes the radio picked last. A function prop of the switch, so it still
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
    :label="$t('settings.name')"
    :sheet-title="$t('settings.name')"
    sheet-icon="settings"
    close-on-focus-out
    initial-focus="[role=radio][aria-checked=true]"
  >
    <template #trigger="{ trigger }">
      <!-- The kit's clay icon button in its default colour and size, as the Winnie card's ⋯ menu (#568). -->
      <UiIconButton
        v-bind="trigger"
        :class="phoneSize && 'max-sm:size-11'"
        icon="settings"
        :label="$t('settings.name')"
      />
    </template>

    <div class="flex w-max max-w-full flex-col gap-4 p-4 max-sm:w-full max-sm:px-0 max-sm:pt-1">
      <!-- The Theme's word over its three choices, as the Look's below: the two groups don't blur. -->
      <div class="flex flex-col gap-2">
        <span class="flex items-center px-1.5">
          <span aria-hidden="true" class="text-[13px] leading-[1.3] [font-weight:var(--font-weight-heavy)] text-text-muted">{{ $t("settings.theme.label") }}</span>
        </span>
        <UiThemeSwitch
          :model-value="shown"
          :system-theme="systemTheme"
          :swap="swap"
          @update:model-value="value => picked = value"
        />
      </div>

      <!-- The kit's `cog-group`: the Look's word over its two choices. On a Showcase page the `cog-note` is the ⓘ beside the
           word (#796), whose explanation describes the choices too. -->
      <div class="flex flex-col gap-2">
        <span class="flex items-center gap-1.5 px-1.5 [&>button]:-my-1">
          <span aria-hidden="true" class="text-[13px] leading-[1.3] [font-weight:var(--font-weight-heavy)] text-text-muted">{{ $t("settings.look.label") }}</span>
          <UiInfoPopover
            v-if="showcase"
            :label="$t('common.aboutField', { name: $t('settings.look.label') })"
            :text="$t('settings.look.showcaseNote')"
            :bubble-id="lookNoteId"
          />
        </span>
        <UiLookSwitch
          :model-value="look"
          :described-by="showcase ? lookNoteId : undefined"
          @update:model-value="value => emit('look', value)"
        />
      </div>

      <div class="flex flex-col gap-1.5 px-1.5">
        <div class="flex items-center justify-between gap-4">
          <span aria-hidden="true" class="text-sm [font-weight:var(--font-weight-heavy)]">{{ $t("settings.reduceMotion.label") }}</span>
          <UiSwitch
            :model-value="reduceMotion || deviceReducesMotion"
            :label="$t('settings.reduceMotion.label')"
            :disabled="deviceReducesMotion"
            :class="deviceReducesMotion && 'cursor-not-allowed'"
            :aria-describedby="deviceReducesMotion ? hintId : undefined"
            @update:model-value="value => emit('motion', value)"
          />
        </div>
        <p
          v-if="deviceReducesMotion"
          :id="hintId"
          class="m-0 max-w-64 text-[13px] font-semibold text-pretty text-text-muted"
        >
          {{ $t("settings.reduceMotion.deviceHint") }}
        </p>
      </div>

      <div class="flex items-center justify-between gap-4 ps-1.5">
        <span aria-hidden="true" class="text-sm [font-weight:var(--font-weight-heavy)]">{{ $t("settings.language.label") }}</span>
        <UiLanguageSwitch
          :model-value="language"
          :label="$t('settings.language.label')"
          @update:model-value="value => emit('language', value)"
        />
      </div>
    </div>
  </UiPopover>
</template>
