<script setup lang="ts">
import type { DiscordSettingsForm } from "~/utils/discord-settings";
import type { WinnieSettings } from "~/utils/winnie-settings";

// The Winnie settings dialog (#618): "Settings" in the Winnie menu opens it. It is the kit's modal in its wide settings
// size (#727, frame 20a) with the Winnie settings in groups, in place of the hand-off's Settings tab (frames 01a, 01b;
// `docs/design-deviations.md`). On a phone it is a sheet with the groups stacked (20a-phone, #674). Each change saves on its own, so its one action is Done; beside it, where the scrolling
// settings never take it out of view, the saved feedback says once per save that it went through, or why it did not. It only draws: the container `WorkspaceWinnieSettingsModal` saves.
defineProps<{
  /** The shown Winnie's settings. */
  settings: WinnieSettings;
  /** The shown Winnie's Discord notifications, each action saved on its own (#623). */
  discord: DiscordSettingsForm;
  /** The count of saves that went through: each one says so. */
  saves: number;
  /** Why the last change was not saved. */
  error?: string;
}>();

const emit = defineEmits<{
  /** A setting was changed: only what changed. */
  change: [changes: Partial<WinnieSettings>];
}>();

const { t } = useI18n();
const modal = useTemplateRef("modal");

defineExpose({
  open: () => modal.value?.open(),
  close: () => modal.value?.close(),
});
</script>

<template>
  <UiModal
    ref="modal"
    :title="t('workspace.winnieSettings.title')"
    :subtitle="t('workspace.winnieSettings.lead')"
    icon="settings"
    size="wide-settings"
    sheet
    :action-label="t('workspace.winnieSettings.done')"
    :busy-label="t('workspace.winnieSettings.done')"
  >
    <WinnieSettings
      :settings="settings"
      :discord="discord"
      @change="emit('change', $event)"
    />
    <template #actions>
      <!-- Keyed by the save, so each save is announced again, also with the same words. -->
      <UiFieldMessage
        v-if="error"
        :key="`error-${saves}`"
        class="mt-0! mr-auto"
        variant="error"
      >
        {{ error }}
      </UiFieldMessage>
      <UiFieldMessage
        v-else-if="saves > 0"
        :key="`saved-${saves}`"
        class="mt-0! mr-auto"
        variant="success"
      >
        {{ t("workspace.winnieSettings.saved") }}
      </UiFieldMessage>
      <UiButton
        variant="primary"
        icon="check"
        @click="modal?.close()"
      >
        {{ t("workspace.winnieSettings.done") }}
      </UiButton>
    </template>
  </UiModal>
</template>
