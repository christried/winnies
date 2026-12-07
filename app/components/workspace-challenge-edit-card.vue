<script setup lang="ts">
import type { FaceMood } from "#shared/utils/mood";
import type { ChallengeRow } from "~/stores/winnies";
import type { EditFocus } from "~/utils/edit-challenge-form";
import { editChallengeForm } from "~/utils/edit-challenge-form";

// The Workspace's edit card (#419): the one write and the store around the presentational `ChallengeEditCard`. Save
// sends Game, Win Condition, Note (#581) and Target in one request that stores all or nothing (#411). The answer goes through
// `replaceChallenge` as a Won's does, so a Target that wins or un-wins the Challenge, or completes the Winnie for the
// first time, shows like any other. A failure that is not a field's is a toast, and the card stays open with its text.
const props = defineProps<{
  /** The Challenge being edited: the form opens on it */
  challenge: ChallengeRow;
  /** The row's Face */
  mood: FaceMood;
  /** The field that takes the focus on opening */
  focus: EditFocus;
}>();

const emit = defineEmits<{
  /** Saved, or nothing to save: the card has closed. */
  saved: [];
}>();

const winnieStore = useWinnieStore();
const { t } = useI18n();

// The card mounts on opening, so each opening starts from the Challenge as stored.
const form = editChallengeForm<ChallengeRow>(props.challenge, {
  save: async (body) => {
    const saved = await $fetch(`/api/challenges/${props.challenge.id}`, { method: "PATCH", body });
    return saved;
  },
  onSaved: saved => winnieStore.replaceChallenge(saved),
  failed: thrown => toastApiError(thrown),
  t,
});

/** Closes the card after a save. */
function saved() {
  winnieStore.stopEdit();
  emit("saved");
}
</script>

<template>
  <ChallengeEditCard
    :form
    :mood
    :focus
    @saved="saved"
    @cancel="winnieStore.stopEdit()"
  />
</template>
