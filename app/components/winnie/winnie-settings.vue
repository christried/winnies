<script setup lang="ts">
import type { DiscordSettingsForm } from "~/utils/discord-settings";
import type { WinnieSettings } from "~/utils/winnie-settings";

// The Winnie settings (#618, spec #603): one component for both places they are set. The Create Winnie dialog shows it
// under Advanced settings and sends what it holds with Create; the Winnie settings dialog shows it and saves each change
// on its own. The settings sit in groups with a heading (#727, `WinnieSettingsGroup`): Losses, with Track losses, then
// the Discord notifications (#623), whose form the caller hands in: it keeps them for Create in the one dialog and saves
// each action in the other. The last group is Players (#682, frame 30f): its switch and the sentence that Viewers see
// the names; the team itself is built on the Bench. While Players is on, a second switch under it: "A Player can be on
// several Challenges at once" (#684). It only draws and says what changed: the caller keeps the settings.
defineProps<{
  /** The settings as they stand. */
  settings: WinnieSettings;
  /** The Discord notifications' state and actions (#623). */
  discord: DiscordSettingsForm;
  /** No setting takes a change, e.g. while the Winnie is being created. */
  disabled?: boolean;
}>();

const emit = defineEmits<{
  /** A setting was changed: only what changed. */
  change: [changes: Partial<WinnieSettings>];
}>();
</script>

<template>
  <!-- A container: the groups' two columns need the room of the wide dialog, not of the viewport. -->
  <div data-winnie-settings class="@container flex flex-col">
    <WinnieSettingsGroup
      :title="$t('workspace.winnieSettings.losses.title')"
      :description="$t('workspace.winnieSettings.losses.description')"
    >
      <WinnieSettingList>
        <WinnieSettingRow
          icon="heart_broken"
          tone="danger"
          :title="$t('workspace.winnieSettings.trackLosses.title')"
          :description="$t('workspace.winnieSettings.trackLosses.description')"
          :model-value="settings.trackLosses"
          :disabled="disabled"
          @update:model-value="emit('change', { trackLosses: $event })"
        />
      </WinnieSettingList>
    </WinnieSettingsGroup>
    <WinnieDiscordSettings
      :discord="discord"
      :track-losses="settings.trackLosses"
      :disabled="disabled"
    />
    <WinnieSettingsGroup
      :title="$t('workspace.winnieSettings.players.title')"
      :description="$t('workspace.winnieSettings.players.description')"
    >
      <WinnieSettingList>
        <WinnieSettingRow
          icon="group"
          tone="lilac"
          :title="$t('workspace.winnieSettings.playersOn.title')"
          :description="$t('workspace.winnieSettings.playersOn.description')"
          :model-value="settings.playersOn"
          :disabled="disabled"
          @update:model-value="emit('change', { playersOn: $event })"
        />
        <WinnieSettingRow
          v-if="settings.playersOn"
          icon="control_point_duplicate"
          tone="plain"
          :title="$t('workspace.winnieSettings.severalAtOnce.title')"
          :description="$t('workspace.winnieSettings.severalAtOnce.description')"
          :model-value="settings.severalAtOnce"
          :disabled="disabled"
          data-several-at-once
          @update:model-value="emit('change', { severalAtOnce: $event })"
        />
      </WinnieSettingList>
      <p data-players-public class="m-0 flex items-start gap-2 px-1.5 text-sm leading-normal font-semibold [text-wrap:pretty] text-text-muted">
        <UiIcon
          name="visibility"
          size="sm"
          class="mt-0.5 flex-none"
        />
        {{ $t("workspace.winnieSettings.players.public") }}
      </p>
    </WinnieSettingsGroup>
  </div>
</template>
