<script setup lang="ts">
import type { OverlayFont, OverlaySettings, OverlaySettingsPatch } from "#shared/schemas/overlay-settings";
import { OVERLAY_FONTS } from "#shared/schemas/overlay-settings";
import { OVERLAY_FONT_FACES } from "~/utils/overlay-look/font";

// Font (#691, frame 29a), a group of the Overlay settings: six picture tiles, each a sample, "Bär 1:24", in its font
// over the font's name and a line on its character. A tile's sample names its font, so a browser downloads a font when
// its tile is shown, and the Overlay only the chosen one. A choice is an `update`, which the page shows and writes.
defineProps<{
  /** The settings in hand */
  settings: OverlaySettings;
}>();

const emit = defineEmits<{
  /** A change, to show and write */
  update: [patch: OverlaySettingsPatch];
  /** A change to show only: a slider while it is dragged */
  preview: [patch: OverlaySettingsPatch];
}>();

const { t } = useI18n();

// A font's name is its own in every language, as a language's own name is: the family `fonts.css` declares.
const fonts = computed(() => OVERLAY_FONTS.map(value => ({
  value,
  label: OVERLAY_FONT_FACES[value].family,
  sub: t(`overlaySettings.font.note.${value}`),
})));

/**
 * The sample's face: its font at its one weight, and the body face for what it lacks.
 * @param font the tile's font
 * @returns the inline style
 */
function sampleFace(font: OverlayFont): Record<string, string> {
  const { family, weight } = OVERLAY_FONT_FACES[font];
  return {
    fontFamily: `'${family}', var(--font-body)`,
    fontWeight: String(weight),
  };
}
</script>

<template>
  <OverlaySettingsGroup
    data-overlay-settings="font"
    :title="t('overlaySettings.font.title')"
    :lead="t('overlaySettings.font.lead')"
  >
    <UiChoiceTiles
      :model-value="settings.font"
      :options="fonts"
      :label="t('overlaySettings.font.title')"
      @update:model-value="emit('update', { font: $event })"
    >
      <template #picture="{ option }">
        <!-- The kit's `font-sample`: a sunken well with the sample in the tile's font. -->
        <span
          aria-hidden="true"
          data-font-sample
          class="flex h-14 items-center justify-center rounded-[14px] bg-surface-sunken text-[24px]/[1.2] text-text"
          :style="sampleFace(option.value)"
        >{{ t("overlaySettings.font.sample") }}</span>
      </template>
    </UiChoiceTiles>
  </OverlaySettingsGroup>
</template>
