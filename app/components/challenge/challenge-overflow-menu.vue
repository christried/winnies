<script setup lang="ts">
import type { ChallengeRow } from "~/stores/winnies";

// The Challenge's overflow menu (#418, frame 08e): the handoff's `row.menu` on R2's `UiMenu`, in the prototype's order
// (WinniesWorkspace.dc.html `rowVM`): Edit, Add counter or Remove counter, Pin or Unpin, Reset timer, Duplicate, a rule,
// Delete. Presentational: each item only asks, and `WorkspaceChallengeMenu` does it, so the stories need no store.
// `UiMenu` gives the focus back to the trigger when it closes, by a choice, by Esc or by Tab. It keeps the side it opened
// on until it closes (#501): the pointer that moves into it must not see it jump to the row's other side.
const props = defineProps<{
  /** The Challenge the menu acts on: its game names the trigger, its Target and its pin pick the words of the pairs */
  challenge: Pick<ChallengeRow, "game" | "target" | "pinned">;
}>();

const emit = defineEmits<{
  /** Edit the Challenge */
  edit: [];
  /** Give the Challenge a Counter */
  addCounter: [];
  /** Take the Counter away, at once */
  removeCounter: [];
  /** Pin (`true`) or unpin (`false`) the Challenge */
  pin: [next: boolean];
  /** Stop the Challenge Timer and set it to zero */
  resetTimer: [];
  /** Put a fresh copy directly below the Challenge */
  duplicate: [];
  /** Delete the Challenge */
  delete: [];
}>();

const hasCounter = computed(() => props.challenge.target > 0);
</script>

<template>
  <UiMenu hold-side>
    <template #trigger="{ trigger }">
      <UiIconButton
        v-bind="trigger"
        icon="more_vert"
        :label="`More options for ${challenge.game}`"
        variant="ghost"
        size="sm"
      />
    </template>

    <UiMenuItem icon="edit" @click="emit('edit')">
      Edit
    </UiMenuItem>
    <UiMenuItem
      v-if="hasCounter"
      icon="exposure_neg_1"
      @click="emit('removeCounter')"
    >
      Remove counter
    </UiMenuItem>
    <UiMenuItem
      v-else
      icon="exposure_plus_1"
      @click="emit('addCounter')"
    >
      Add counter
    </UiMenuItem>
    <UiMenuItem icon="push_pin" @click="emit('pin', !challenge.pinned)">
      {{ challenge.pinned ? "Unpin" : "Pin" }}
    </UiMenuItem>
    <UiMenuItem icon="restart_alt" @click="emit('resetTimer')">
      Reset timer
    </UiMenuItem>
    <UiMenuItem icon="control_point_duplicate" @click="emit('duplicate')">
      Duplicate
    </UiMenuItem>
    <UiMenuItem separator />
    <UiMenuItem
      icon="delete"
      danger
      @click="emit('delete')"
    >
      Delete
    </UiMenuItem>
  </UiMenu>
</template>
