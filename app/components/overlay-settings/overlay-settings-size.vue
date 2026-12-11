<script setup lang="ts">
import type { OverlaySettings, OverlaySettingsPatch } from "#shared/schemas/overlay-settings";
import { OVERLAY_SIZES } from "#shared/schemas/overlay-settings";
import { SIZE_LETTERS, SIZE_NAMES } from "~/utils/overlay-settings/describe";

// Size (#690, frame 29a), a group of the Overlay settings: S, M, L or XL, one segmented choice over the row, each named
// in full for a screen reader (Small to Extra large, story 58). The size scales the whole Overlay by one factor
// (`OVERLAY_SIZE_SCALE`), M as today. A choice is an `update`, which the page
// shows and writes.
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

const sizes = computed(() => OVERLAY_SIZES.map(value => ({
  value,
  label: SIZE_LETTERS[value],
  name: t(SIZE_NAMES[value]),
})));
</script>

<template>
  <OverlaySettingsGroup
    data-overlay-settings="size"
    :title="t('overlaySettings.size.title')"
    :lead="t('overlaySettings.size.lead')"
  >
    <UiSegmented
      :model-value="settings.size"
      :options="sizes"
      :label="t('overlaySettings.size.title')"
      block
      @update:model-value="emit('update', { size: $event })"
    />
  </OverlaySettingsGroup>
</template>
