<script setup lang="ts">
import type { OverlayMotion, OverlaySettings, OverlaySettingsPatch } from "#shared/schemas/overlay-settings";
import { lookDraws } from "~/utils/overlay-look/in-look";

// Motion (#693, frame 29a): Full or Calm, a segmented choice over the group's width, the confetti's switch in a raised
// list, and the line on what Calm does. Full is today's Broadcast motion; Calm is the token file's preset; the confetti
// off keeps Full's motion without a particle (Part 9). The Overlay and the preview take them on the element that holds
// the Overlay (`overlayMotion`). A change is shown and written at once (`update`): neither is a slider. With the
// Overlay's Look on Minimal (#720) the confetti's switch is hidden (`lookDraws`), not disabled, and keeps its value; the Calm note
// stays as it is (the product owner's answer, spec #653).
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

const MOTION_OPTIONS = computed(() => [
  {
    value: "full" as OverlayMotion,
    label: t("overlaySettings.motion.full"),
  },
  {
    value: "calm" as OverlayMotion,
    label: t("overlaySettings.motion.calm"),
  },
]);
</script>

<template>
  <OverlaySettingsGroup
    data-overlay-settings="motion"
    :title="t('overlaySettings.motion.title')"
    :lead="t('overlaySettings.motion.lead')"
  >
    <div class="flex flex-col gap-3.5">
      <UiSegmented
        :model-value="settings.motion"
        :options="MOTION_OPTIONS"
        :label="t('overlaySettings.motion.title')"
        block
        @update:model-value="emit('update', { motion: $event })"
      />
      <WinnieSettingList v-if="lookDraws(settings.look, 'confetti')">
        <WinnieSettingRow
          icon="celebration"
          tone="plain"
          :title="t('overlaySettings.motion.confetti')"
          :description="t('overlaySettings.motion.confettiNote')"
          :model-value="settings.confetti"
          @update:model-value="emit('update', { confetti: $event })"
        />
      </WinnieSettingList>
      <p class="m-0 text-sm leading-normal font-semibold [text-wrap:pretty] text-text-muted">
        {{ t("overlaySettings.motion.calmNote") }}
      </p>
    </div>
  </OverlaySettingsGroup>
</template>
