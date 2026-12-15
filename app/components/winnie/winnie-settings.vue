<script setup lang="ts">
import type { ResetPostFacts } from "#shared/utils/discord-posts";
import type { DiscordSettingsForm } from "~/utils/discord-settings";
import type { RunChallengeGame } from "~/utils/lives";
import type { WinnieSettings } from "~/utils/winnie-settings";
import { lossesTracked } from "#shared/utils/gauntlet";
import { lossesSummaryWords, playersSummaryWords } from "~/utils/settings-summaries";

// The Winnie settings (#618, spec #603): one component for both places they are set. The Create Winnie dialog shows it
// under the name and Surprise me (#797) and sends what it holds with Create; the Winnie settings dialog shows it and saves each change
// on its own. The settings sit in groups with a heading (#727, `WinnieSettingsGroup`): Losses, with Track losses, then
// the Discord notifications (#623), whose form the caller hands in: it keeps them for Create in the one dialog and saves
// each action in the other. The last group is Players (#682, frame 30f): its switch and the sentence that Viewers see
// the names; the team itself is built on the Bench. While Players is on, a second switch under it: "A Player can be on
// several Challenges at once" (#684). The first group is the Game Mode (spec #698, `WinnieGameMode`): in a Gauntlet,
// which always counts Losses, Track losses shows On and out of reach, and says why (frame 25a); back on Standard it shows
// what the Owner had set, which a Gauntlet never changes. Each group folds on its own, folded when the dialog opens, and
// says its state in one line while folded (#797, `settings-summaries.ts`). It only draws and says what changed: the
// caller keeps the settings.
const props = withDefaults(defineProps<{
  /** The settings as they stand. */
  settings: WinnieSettings;
  /** The Winnie's Challenges with their Losses in the Run, for the floor of a Gauntlet's Lives; none in Create Winnie. */
  run?: readonly RunChallengeGame[];
  /** The Discord notifications' state and actions (#623). */
  discord: DiscordSettingsForm;
  /** No setting takes a change, e.g. while the Winnie is being created. */
  disabled?: boolean;
  /** What a Gauntlet's Reset post would name if the Run ended now (spec #698, #738); none in Create Winnie. */
  resetPreview?: ResetPostFacts | null;
  /** How many Players the team has, for the Players' summary; none in Create Winnie. */
  players?: number;
}>(), {
  players: 0,
  run: () => [],
  resetPreview: null,
  disabled: false,
});

const emit = defineEmits<{
  /** A setting was changed: only what changed. */
  change: [changes: Partial<WinnieSettings>];
}>();

/** A setting holds what it refused (the Lives field's number), so nothing can be sent until it is fixed. */
const held = defineModel<boolean>("held", { default: false });

const { t } = useI18n();
</script>

<template>
  <!-- A container: the groups' two columns need the room of the wide dialog, not of the viewport. -->
  <div data-winnie-settings class="@container flex flex-col">
    <WinnieGameMode
      v-model:held="held"
      :settings="settings"
      :run="run"
      :disabled="disabled"
      @change="emit('change', $event)"
    />
    <WinnieSettingsGroup
      :title="$t('workspace.winnieSettings.losses.title')"
      :description="$t('workspace.winnieSettings.losses.description')"
      :summary="lossesSummaryWords(settings, t)"
    >
      <WinnieSettingList>
        <WinnieSettingRow
          icon="heart_broken"
          tone="danger"
          :title="$t('workspace.winnieSettings.trackLosses.title')"
          :description="settings.gameMode === 'gauntlet'
            ? $t('workspace.winnieSettings.trackLosses.gauntlet')
            : $t('workspace.winnieSettings.trackLosses.description')"
          :model-value="lossesTracked(settings)"
          :disabled="disabled || settings.gameMode === 'gauntlet'"
          @update:model-value="emit('change', { trackLosses: $event })"
        />
      </WinnieSettingList>
    </WinnieSettingsGroup>
    <WinnieDiscordSettings
      :discord="discord"
      :track-losses="lossesTracked(settings)"
      :gauntlet="settings.gameMode === 'gauntlet'"
      :reset-preview="resetPreview"
      :disabled="disabled"
    />
    <WinnieSettingsGroup
      :title="$t('workspace.winnieSettings.players.title')"
      :description="$t('workspace.winnieSettings.players.description')"
      :summary="playersSummaryWords(settings, props.players, t)"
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
