<script setup lang="ts">
import type { GameMode } from "#shared/constants";
import type { LivesRefusal } from "#shared/utils/gauntlet";
import type { RunChallengeGame } from "~/utils/lives";
import type { WinnieSettings } from "~/utils/winnie-settings";
import { GAUNTLET_DEFAULTS, livesFloor, livesRefusal } from "#shared/utils/gauntlet";
import { livesFieldMessage } from "~/utils/lives";

// The Game Mode group of the Winnie settings (spec #698, frames 25a and 25b, 03-components.md Part 10): the first group,
// above Losses, in Create Winnie and in the Winnie settings dialog alike. The picker of Standard and Gauntlet, each with
// its one-line rule; while Gauntlet is picked, a card under it with the Lives (a stepper, 1 to 99) and whether they are
// Shared or Per Challenge, the line for the one picked, and In order (#739), a switch that is off by default.
//
// The Lives are refused outside 1–99 and, mid-Run, below the floor (`livesFloor`), so a change never causes a Reset: the
// field turns to the error ring and says what it takes, and nothing is asked for until it is fixed. A switch between
// Shared and Per Challenge whose floor the Lives are under stays where it is, and the Lives field says why. It says when
// it holds such a number (`held`), so Create waits. Picking Standard puts the Gauntlet's settings back to their defaults.
// It only draws and says what changed: the caller saves, and asks first when a switch drops something.
const props = defineProps<{
  /** The settings as they stand. */
  settings: WinnieSettings;
  /** The Winnie's Challenges with their Losses in the Run, for the floor; none in Create Winnie. */
  run: readonly RunChallengeGame[];
  /** Nothing takes a change, e.g. while the Winnie is being created. */
  disabled?: boolean;
}>();

const emit = defineEmits<{
  /** A setting was changed: only what changed. */
  change: [changes: Partial<WinnieSettings>];
}>();

/** The Lives field holds a number it refused, so nothing can be sent until it is fixed. */
const held = defineModel<boolean>("held", { default: false });

const { t } = useI18n();
const messageId = useId();

const gauntlet = computed(() => props.settings.gameMode === "gauntlet");

/** An ask the rule refused, kept until the next one: the Lives typed, or the Shared or Per Challenge picked. */
interface RefusedAsk {
  /** The Lives asked for, or the Lives as they stand */
  lives: number;
  /** Shared or Per Challenge as asked for */
  livesPerChallenge: boolean;
  /** Why it was refused */
  refusal: LivesRefusal;
}
const refused = ref<RefusedAsk | null>(null);
watch(() => [props.settings.gameMode, props.settings.lives, props.settings.livesPerChallenge] as const, () => {
  refused.value = null;
});
watch(refused, (now) => {
  held.value = now !== null;
}, { immediate: true });

const floor = computed(() => livesFloor(props.settings.livesPerChallenge, props.run));
const message = computed(() => refused.value && livesFieldMessage(
  refused.value.refusal,
  livesFloor(refused.value.livesPerChallenge, props.run),
  t,
));

const MODES = computed(() => [
  {
    value: "standard" as const,
    label: t("workspace.winnieSettings.gameMode.standard.name"),
    rule: t("workspace.winnieSettings.gameMode.standard.rule"),
    icon: "flag" as const,
  },
  {
    value: "gauntlet" as const,
    label: t("workspace.winnieSettings.gameMode.gauntlet.name"),
    rule: t("workspace.winnieSettings.gameMode.gauntlet.rule"),
    icon: "local_fire_department" as const,
  },
]);

const LIVES_ARE = computed(() => [
  {
    value: "shared" as const,
    label: t("workspace.winnieSettings.gameMode.livesAre.shared"),
    icon: "group" as const,
  },
  {
    value: "perChallenge" as const,
    label: t("workspace.winnieSettings.gameMode.livesAre.perChallenge"),
    icon: "format_list_bulleted" as const,
  },
]);

/**
 * Picks a Game Mode: Standard takes the Gauntlet's settings back to their defaults with it.
 * @param gameMode the mode picked
 */
function pick(gameMode: GameMode) {
  emit("change", gameMode === "standard"
    ? { gameMode, ...GAUNTLET_DEFAULTS }
    : { gameMode });
}

/**
 * Asks for Lives, or for Shared or Per Challenge: what the rule takes changes, what it refuses is kept and said.
 * @param lives the Lives asked for
 * @param livesPerChallenge Shared or Per Challenge as asked for
 */
function ask(lives: number, livesPerChallenge: boolean) {
  const refusal = livesRefusal(lives, livesFloor(livesPerChallenge, props.run));
  if (refusal) {
    refused.value = { lives, livesPerChallenge, refusal };
    return;
  }
  refused.value = null;
  if (lives !== props.settings.lives || livesPerChallenge !== props.settings.livesPerChallenge)
    emit("change", { lives, livesPerChallenge });
}

/**
 * Picks Shared or Per Challenge, under the floor of the one picked.
 * @param choice the one picked
 */
function pickLivesAre(choice: "shared" | "perChallenge") {
  if (!props.disabled)
    ask(props.settings.lives, choice === "perChallenge");
}
</script>

<template>
  <WinnieSettingsGroup
    data-game-mode
    :title="t('workspace.winnieSettings.gameMode.title')"
    :description="t('workspace.winnieSettings.gameMode.description')"
  >
    <UiModePicker
      :model-value="settings.gameMode"
      :options="MODES"
      :label="t('workspace.winnieSettings.gameMode.title')"
      :disabled="disabled"
      @update:model-value="pick"
    />
    <WinnieSettingList v-if="gauntlet" data-gauntlet-settings>
      <div class="flex min-h-16 flex-wrap items-start gap-x-3.5 gap-y-3 px-1.5 py-2.5 max-sm:gap-x-3">
        <span aria-hidden="true" class="flex size-10 flex-none items-center justify-center rounded-full bg-accent text-on-accent">
          <UiIcon
            name="shield"
            fill
            :weight="600"
          />
        </span>
        <span class="flex min-w-0 flex-1 flex-col gap-0.5 self-center">
          <span class="text-base leading-[1.3] font-extrabold text-text">
            {{ t("workspace.winnieSettings.gameMode.lives.title") }}
          </span>
          <span class="text-sm leading-normal font-semibold [text-wrap:pretty] text-text-muted">
            {{ t("workspace.winnieSettings.gameMode.lives.description") }}
          </span>
          <UiFieldMessage
            v-if="message"
            :id="messageId"
            variant="error"
          >
            {{ message }}
          </UiFieldMessage>
        </span>
        <UiLivesStepper
          class="max-sm:basis-full max-sm:justify-between"
          :model-value="settings.lives"
          :held="refused?.livesPerChallenge === settings.livesPerChallenge ? refused.lives : null"
          :min="floor.min"
          :label="t('workspace.winnieSettings.gameMode.lives.title')"
          :fewer-label="t('workspace.winnieSettings.gameMode.lives.fewer')"
          :more-label="t('workspace.winnieSettings.gameMode.lives.more')"
          :invalid="refused !== null"
          :described-by="message ? messageId : undefined"
          :disabled="disabled"
          @update:model-value="ask($event, settings.livesPerChallenge)"
        />
      </div>
      <div class="flex min-h-16 flex-wrap items-start gap-x-3.5 gap-y-3 px-1.5 py-2.5 max-sm:gap-x-3">
        <span aria-hidden="true" class="flex size-10 flex-none items-center justify-center rounded-full bg-surface-sunken text-text">
          <UiIcon
            name="group"
            fill
            :weight="600"
          />
        </span>
        <span class="flex min-w-0 flex-1 flex-col gap-0.5 self-center">
          <span class="text-base leading-[1.3] font-extrabold text-text">
            {{ t("workspace.winnieSettings.gameMode.livesAre.title") }}
          </span>
          <span class="text-sm leading-normal font-semibold [text-wrap:pretty] text-text-muted">
            {{ settings.livesPerChallenge
              ? t("workspace.winnieSettings.gameMode.livesAre.perChallengeLine")
              : t("workspace.winnieSettings.gameMode.livesAre.sharedLine") }}
          </span>
        </span>
        <div class="basis-full pl-[54px] max-sm:pl-0">
          <UiSegmented
            :model-value="settings.livesPerChallenge ? 'perChallenge' : 'shared'"
            :options="LIVES_ARE"
            :label="t('workspace.winnieSettings.gameMode.livesAre.title')"
            @update:model-value="pickLivesAre"
          />
        </div>
      </div>
      <WinnieSettingRow
        data-in-order
        icon="format_list_numbered"
        tone="plain"
        :title="t('workspace.winnieSettings.gameMode.inOrder.title')"
        :description="t('workspace.winnieSettings.gameMode.inOrder.description')"
        :model-value="settings.inOrder"
        :disabled="disabled"
        @update:model-value="emit('change', { inOrder: $event })"
      />
    </WinnieSettingList>
  </WinnieSettingsGroup>
</template>
