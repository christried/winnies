<script setup lang="ts">
import type { OverlaySettings, OverlaySettingsPatch } from "#shared/schemas/overlay-settings";

// Look (spec #653 stories 39–52, #720; frames 26i and 26i-phone): the Overlay's own Look, the first group of the Overlay
// settings, whatever the Owner's own Look in the app. Kawaii and Minimal, each with its small picture (the cog's
// `UiLookSwitch`), and the line on what Minimal leaves out, which the radiogroup names as its description. Minimal hides
// the switches of the Faces, Winniebert and the confetti in their groups; their values stay for Kawaii. A change is shown
// and written at once (`update`).
defineProps<{
  /** The settings in hand */
  settings: OverlaySettings;
}>();

const emit = defineEmits<{
  /** A change, to show and write */
  update: [patch: OverlaySettingsPatch];
}>();

const { t } = useI18n();
const noteId = useId();
</script>

<template>
  <OverlaySettingsGroup
    data-overlay-settings="look"
    :title="t('overlaySettings.look.title')"
    :lead="t('overlaySettings.look.lead')"
  >
    <div class="flex flex-col gap-2.5">
      <UiLookSwitch
        :model-value="settings.look"
        :described-by="noteId"
        @update:model-value="emit('update', { look: $event })"
      />
      <p
        :id="noteId"
        class="m-0 text-sm leading-normal font-semibold [text-wrap:pretty] text-text-muted minimal:font-normal"
      >
        {{ t("overlaySettings.look.keptNote") }}
      </p>
    </div>
  </OverlaySettingsGroup>
</template>
