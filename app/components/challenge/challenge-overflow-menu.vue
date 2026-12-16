<script setup lang="ts">
import type { ChallengeRow } from "~/stores/winnies";

// The Challenge's overflow menu (#418, frame 08e): the handoff's `row.menu` on R2's `UiMenu`, in the prototype's order
// (WinniesWorkspace.dc.html `rowVM`; the Note's item from WorkspaceP6 `rowVM`, #581): Edit, Add counter or Remove
// counter, Add note or Edit note, Pin or Unpin, Reset timer, Duplicate, a rule,
// Delete. Presentational: each item only asks, and `WorkspaceChallengeMenu` does it, so the component tests need no store.
// `UiMenu` gives the focus back to the trigger when it closes, by a choice, by Esc or by Tab. It keeps the side it opened
// on until it closes (#501): the pointer that moves into it must not see it jump to the row's other side. On a Given up
// Winnie (spec #165, frame 23c) it still opens, with every item off: the Challenge stands still. In order (#739) offers
// no Pin: nothing is Pinned there.
const props = withDefaults(defineProps<{
  /** The Challenge the menu acts on: its game names the trigger, its Target, its Note and its pin pick the words of the pairs */
  challenge: Pick<ChallengeRow, "game" | "target" | "pinned" | "note"> & Partial<Pick<ChallengeRow, "spec">>;
  /** Every item is off: its Winnie is Given up. */
  disabled?: boolean;
  /** Pin or Unpin is offered; not In order (#739). */
  pinOffered?: boolean;
}>(), { disabled: false, pinOffered: true });

const emit = defineEmits<{
  /** Edit the Challenge */
  edit: [];
  /** Give the Challenge a Counter */
  addCounter: [];
  /** Take the Counter away, at once */
  removeCounter: [];
  /** Open the edit card at the Note */
  editNote: [];
  /** Pin (`true`) or unpin (`false`) the Challenge */
  pin: [next: boolean];
  /** Stop the Challenge Timer and set it to zero */
  resetTimer: [];
  /** Put a fresh copy directly below the Challenge */
  duplicate: [];
  /** Delete the Challenge */
  delete: [];
  /** The menu opened or closed */
  toggle: [open: boolean];
}>();

const { t } = useI18n();
const hasCounter = computed(() => props.challenge.target > 0);
</script>

<template>
  <!-- On a phone the sheet is named after the game, with the Variant under it (frame 08e-phone). -->
  <UiMenu
    hold-side
    :sheet-title="challenge.game"
    :sheet-subtitle="challenge.spec || undefined"
    @toggle="open => emit('toggle', open)"
  >
    <template #trigger="{ trigger }">
      <UiIconButton
        v-bind="trigger"
        icon="more_vert"
        :label="t('workspace.challengeMenu.trigger', { game: challenge.game })"
        variant="ghost"
        size="sm"
      />
    </template>

    <UiMenuItem
      icon="edit"
      :disabled
      @click="emit('edit')"
    >
      {{ t("workspace.challengeMenu.edit") }}
    </UiMenuItem>
    <UiMenuItem
      v-if="hasCounter"
      icon="exposure_neg_1"
      :disabled
      @click="emit('removeCounter')"
    >
      {{ t("workspace.challengeMenu.removeCounter") }}
    </UiMenuItem>
    <UiMenuItem
      v-else
      icon="exposure_plus_1"
      :disabled
      @click="emit('addCounter')"
    >
      {{ t("workspace.challengeMenu.addCounter") }}
    </UiMenuItem>
    <UiMenuItem
      icon="sticky_note_2"
      :disabled
      @click="emit('editNote')"
    >
      {{ challenge.note ? t("workspace.challengeMenu.editNote") : t("workspace.challengeMenu.addNote") }}
    </UiMenuItem>
    <UiMenuItem
      v-if="pinOffered"
      icon="push_pin"
      :disabled
      @click="emit('pin', !challenge.pinned)"
    >
      {{ challenge.pinned ? t("workspace.challengeMenu.unpin") : t("workspace.challengeMenu.pin") }}
    </UiMenuItem>
    <UiMenuItem
      icon="restart_alt"
      :disabled
      @click="emit('resetTimer')"
    >
      {{ t("workspace.challengeMenu.resetTimer") }}
    </UiMenuItem>
    <UiMenuItem
      icon="control_point_duplicate"
      :disabled
      @click="emit('duplicate')"
    >
      {{ t("workspace.challengeMenu.duplicate") }}
    </UiMenuItem>
    <UiMenuItem separator />
    <UiMenuItem
      icon="delete"
      danger
      :disabled
      @click="emit('delete')"
    >
      {{ t("workspace.challengeMenu.delete") }}
    </UiMenuItem>
  </UiMenu>
</template>
