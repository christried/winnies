<script setup lang="ts">
import type { WinnieState } from "#shared/utils/winnie-state";

// The Winnie's overflow menu (#413, frame 08d, `03-components.md` `winnie-overflow`): Rename, Duplicate, Settings
// (#618, frame 01b), a Gauntlet's Runs (#736) and Delete. The handoff's Reset all timers is cut (#177, `docs/design-deviations.md`). After the
// divider, before Delete, a Running or Paused Winnie offers Give up and a Given up one Pick up again in its place (spec
// #165, frame 23a); a Not started or Complete Winnie offers neither, left out rather than off, since it could never work.
// It only draws: the container `WorkspaceWinnieMenu` opens the rename, the Duplicate dialog (#508), the Winnie settings
// dialog and the Delete Winnie modal. The menu gives the
// focus back to its trigger before an item's handler runs, which is where the rename's close and the modals return it.
// While the Winnie's Discord notifications are paused (#624), a warning dot sits on the trigger and on Settings,
// in place of the handoff's sticky toast and tab badge (02f, 02g, `docs/design-deviations.md`); the words say it to a
// screen reader.
// Right after Rename, in every Winnie state, Add Briefing opens the Briefing dialog on a Winnie without one and Edit
// Briefing on a Winnie with one (#766, frame 31a).

const props = defineProps<{
  /** Where the Winnie stands: whether Give up or Pick up again shows. */
  state: WinnieState;
  /** The Winnie's Discord notifications are paused: the warning dot shows. */
  attention?: boolean;
  /** The Winnie's name, the sheet's title on a phone (frame 08d-phone). */
  name?: string;
  /** The Winnie is a Gauntlet: Runs shows (#736). */
  gauntlet?: boolean;
  /** The Winnie has a Briefing: Edit Briefing in Add Briefing's place. */
  briefed?: boolean;
}>();

const emit = defineEmits<{
  /** Rename was chosen. */
  rename: [];
  /** Add Briefing or Edit Briefing was chosen. */
  briefing: [];
  /** Duplicate was chosen. */
  duplicate: [];
  /** Settings was chosen. */
  settings: [];
  /** Runs was chosen, in a Gauntlet. */
  runs: [];
  /** Give up was chosen: it asks first. */
  giveUp: [];
  /** Pick up again was chosen: it acts at once. */
  pickUp: [];
  /** Delete was chosen. */
  delete: [];
}>();

const { t } = useI18n();
const attentionId = useId();
const givable = computed(() => props.state === "running" || props.state === "paused");
</script>

<template>
  <UiMenu :sheet-title="name">
    <template #trigger="{ trigger }">
      <span class="relative inline-flex flex-none">
        <UiIconButton
          v-bind="trigger"
          icon="more_horiz"
          :label="t('workspace.winnieMenu.trigger')"
          :aria-describedby="attention ? attentionId : undefined"
        />
        <template v-if="attention">
          <span
            data-attention-dot
            aria-hidden="true"
            class="pointer-events-none absolute -top-0.5 -right-0.5 size-3.5 rounded-full bg-danger shadow-[0_0_0_3px_var(--color-surface)]"
          />
          <span :id="attentionId" class="sr-only">{{ t("workspace.winnieMenu.attention") }}</span>
        </template>
      </span>
    </template>

    <UiMenuItem icon="edit" @click="emit('rename')">
      {{ t("workspace.winnieMenu.rename") }}
    </UiMenuItem>
    <UiMenuItem :icon="briefed ? 'assignment' : 'assignment_add'" @click="emit('briefing')">
      {{ briefed ? t("workspace.winnieMenu.editBriefing") : t("workspace.winnieMenu.addBriefing") }}
    </UiMenuItem>
    <UiMenuItem icon="control_point_duplicate" @click="emit('duplicate')">
      {{ t("workspace.winnieMenu.duplicate") }}
    </UiMenuItem>
    <UiMenuItem icon="settings" @click="emit('settings')">
      {{ t("workspace.winnieMenu.settings") }}
      <template v-if="attention">
        <span
          data-attention-dot
          aria-hidden="true"
          class="ml-1.5 inline-block size-2.5 rounded-full bg-danger align-middle"
        />
        <span class="sr-only">{{ t("workspace.winnieMenu.attention") }}</span>
      </template>
    </UiMenuItem>
    <UiMenuItem
      v-if="gauntlet"
      icon="history"
      @click="emit('runs')"
    >
      {{ t("workspace.winnieMenu.runs") }}
    </UiMenuItem>
    <UiMenuItem separator />
    <UiMenuItem
      v-if="givable"
      icon="flag"
      @click="emit('giveUp')"
    >
      {{ t("workspace.winnieMenu.giveUp") }}
    </UiMenuItem>
    <UiMenuItem
      v-else-if="state === 'given-up'"
      icon="play_circle"
      @click="emit('pickUp')"
    >
      {{ t("workspace.winnieMenu.pickUp") }}
    </UiMenuItem>
    <UiMenuItem
      icon="delete"
      danger
      @click="emit('delete')"
    >
      {{ t("workspace.winnieMenu.delete") }}
    </UiMenuItem>
  </UiMenu>
</template>
