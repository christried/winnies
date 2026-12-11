<script setup lang="ts">
import type { OverlaySettings, OverlaySettingsPatch } from "#shared/schemas/overlay-settings";

// Placement (frame 29a), a group of the Overlay settings: its heading and line, wired into the page by #688. Its controls
// are #690's: where the Overlay sits (six tiles with a picture: the four corners and the sidebar left and right) and its width (Narrow, Normal, Wide). They read `settings` and report a change as `update`, which the page shows and writes, or as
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
    data-overlay-settings="placement"
    :title="t('overlaySettings.placement.title')"
    :lead="t('overlaySettings.placement.lead')"
  />
</template>
