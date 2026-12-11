<script setup lang="ts">
import type { OverlaySettings, OverlaySettingsPatch } from "#shared/schemas/overlay-settings";

// Background (frame 29a), a group of the Overlay settings: its heading and line, wired into the page by #688. Its controls
// are #692's: the light card, the dark card or transparent (three tiles with a picture), and the card's opacity (a slider, none for transparent). They read `settings` and report a change as `update`, which the page shows and writes, or as
// `preview`, which it only shows (a slider while it is dragged). The page does not change for them.
defineProps<{
  /** The settings in hand */
  settings: OverlaySettings;
}>();

defineEmits<{
  /** A change, to show and write */
  update: [patch: OverlaySettingsPatch];
  /** A change to show only: a slider while it is dragged */
  preview: [patch: OverlaySettingsPatch];
}>();

const { t } = useI18n();
</script>

<template>
  <OverlaySettingsGroup
    data-overlay-settings="background"
    :title="t('overlaySettings.background.title')"
    :lead="t('overlaySettings.background.lead')"
  />
</template>
