<script setup lang="ts">
import type { WinnieSettings } from "~/utils/winnie-settings";

// The Winnie settings (#618, spec #603): one component for both places they are set. The Create Winnie dialog shows it
// under Advanced settings and sends what it holds with Create; the Winnie settings dialog shows it and saves each change
// on its own. Track losses is the first setting; the Discord notifications (#623) join it here as a section of their
// own. It only draws and says what changed: the caller keeps the settings.
defineProps<{
  /** The settings as they stand. */
  settings: WinnieSettings;
  /** No setting takes a change, e.g. while the Winnie is being created. */
  disabled?: boolean;
}>();

const emit = defineEmits<{
  /** A setting was changed: only what changed. */
  change: [changes: Partial<WinnieSettings>];
}>();
</script>

<template>
  <div data-winnie-settings class="flex flex-col gap-3.5">
    <WinnieSettingRow
      icon="heart_broken"
      :title="$t('workspace.winnieSettings.trackLosses.title')"
      :description="$t('workspace.winnieSettings.trackLosses.description')"
      :model-value="settings.trackLosses"
      :disabled="disabled"
      @update:model-value="emit('change', { trackLosses: $event })"
    />
  </div>
</template>
