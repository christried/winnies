<script setup lang="ts">
import type { OverlaySettings, OverlaySettingsPatch } from "#shared/schemas/overlay-settings";
import { OVERLAY_PAGE_SECONDS, OVERLAY_PER_PAGE } from "#shared/schemas/overlay-settings";

// Paging (#688, frame 29a): the Challenges a page, 3 to 8, and the seconds a page, 5 to 30, each a slider that the
// preview follows while it is dragged and that writes where it is let go. A page holds the chosen count, or fewer where
// the frame has no room for it at the Overlay's size (`overlayPaging`).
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
const seconds = (value: number) => t("overlaySettings.paging.secondsValue", { seconds: value });
const secondsSpoken = (value: number) => t("overlaySettings.paging.secondsSpoken", { seconds: value });
</script>

<template>
  <OverlaySettingsGroup
    data-overlay-settings="paging"
    :title="t('overlaySettings.paging.title')"
    :lead="t('overlaySettings.paging.lead')"
  >
    <div class="flex flex-col gap-3.5 rounded-[26px] bg-surface-raised px-4.5 pt-3.5 pb-2.5 shadow-raised minimal:rounded-xl">
      <UiSlider
        :model-value="settings.perPage"
        :min="OVERLAY_PER_PAGE.min"
        :max="OVERLAY_PER_PAGE.max"
        :label="t('overlaySettings.paging.perPage')"
        @input="emit('preview', { perPage: $event })"
        @update:model-value="emit('update', { perPage: $event })"
      />
      <UiSlider
        :model-value="settings.pageSeconds"
        :min="OVERLAY_PAGE_SECONDS.min"
        :max="OVERLAY_PAGE_SECONDS.max"
        :label="t('overlaySettings.paging.seconds')"
        :format="seconds"
        :spoken="secondsSpoken"
        @input="emit('preview', { pageSeconds: $event })"
        @update:model-value="emit('update', { pageSeconds: $event })"
      />
    </div>
  </OverlaySettingsGroup>
</template>
