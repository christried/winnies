<script setup lang="ts">
import type { ResetPostFacts } from "#shared/utils/discord-posts";
import type { DiscordSettingsForm } from "~/utils/discord-settings";
import type { RunChallengeGame } from "~/utils/lives";
import type { WinnieSettings } from "~/utils/winnie-settings";
import { switchDrops } from "#shared/utils/gauntlet";
import { switchGoes } from "~/utils/lives";

// The Winnie settings dialog (#618): "Settings" in the Winnie menu opens it. It is the kit's modal in its wide settings
// size (#727, frame 20a) with the Winnie settings in groups, in place of the hand-off's Settings tab (frames 01a, 01b;
// `docs/design-deviations.md`). On a phone it is a sheet with the groups stacked (20a-phone, #674). Each change saves on its own, so its one action is Done; beside it, where the scrolling
// settings never take it out of view, the saved feedback says once per save that it went through, or why it did not.
// A switch of the Game Mode to Standard that drops something of the Gauntlet (spec #698, frame 25b, `switchDrops`) is
// asked first, in a dialog over this one (`WinnieSwitchToStandardModal`); every other change, and every switch that
// drops nothing, goes at once. Every group opens folded (#797). It only draws: the container `WorkspaceWinnieSettingsModal` saves.
const props = withDefaults(defineProps<{
  /** The shown Winnie's settings. */
  settings: WinnieSettings;
  /** The shown Winnie's Discord notifications, each action saved on its own (#623). */
  discord: DiscordSettingsForm;
  /** The count of saves that went through: each one says so. */
  saves: number;
  /** Why the last change was not saved. */
  error?: string;
  /** The shown Winnie's name, which the dialog before a switch names. */
  name?: string;
  /** The shown Winnie's current Run: a Run beyond the first means ended Runs that a switch to Standard drops. */
  runNumber?: number;
  /** The shown Winnie's Challenges with their Losses in the Run, for the floor of a Gauntlet's Lives. */
  run?: readonly RunChallengeGame[];
  /** What a Gauntlet's Reset post would name if the Run ended now (spec #698, #738). */
  resetPreview?: ResetPostFacts | null;
  /** How many Players the shown Winnie's team has, for the Players group's summary (#797). */
  players?: number;
}>(), {
  players: 0,
  resetPreview: null,
  error: undefined,
  name: "",
  runNumber: 1,
  run: () => [],
});

const emit = defineEmits<{
  /** A setting was changed: only what changed. */
  change: [changes: Partial<WinnieSettings>];
}>();

const { t } = useI18n();
const modal = useTemplateRef("modal");
const switchModal = useTemplateRef("switchModal");

/** The switch to Standard the dialog over this one asks about, until it is confirmed. */
const asked = ref<Partial<WinnieSettings> | null>(null);
const goes = computed(() => switchGoes({ ...props.settings, runNumber: props.runNumber }, t));

/**
 * Takes a change: a switch that drops something is asked first.
 * @param changes only what changed
 */
function change(changes: Partial<WinnieSettings>) {
  if (changes.gameMode && switchDrops({ ...props.settings, runNumber: props.runNumber }, changes.gameMode)) {
    asked.value = changes;
    void switchModal.value?.open();
    return;
  }
  emit("change", changes);
}

/** The switch was confirmed: it goes, and the dialog over this one closes. */
function confirmSwitch() {
  if (asked.value)
    emit("change", asked.value);
  asked.value = null;
  switchModal.value?.close();
}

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
      :run="run"
      :reset-preview="resetPreview"
      :players="players"
      @change="change"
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
  <WinnieSwitchToStandardModal
    ref="switchModal"
    :name="name"
    :goes="goes"
    @confirm="confirmSwitch"
  />
</template>
