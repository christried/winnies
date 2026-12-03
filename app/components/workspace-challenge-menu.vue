<script setup lang="ts">
import type { ChallengeRow } from "~/stores/winnies";
import { duplicateRefusalMessage } from "~/utils/duplicate-challenge";

// The Workspace's Challenge menu (#418): the requests and the store around the presentational `ChallengeOverflowMenu`.
// Edit opens the edit card (#419), and so does Add counter, with the Target focused: it no longer sets a Target of 1.
// Remove counter stays one press. Delete keeps today's behaviour until Delete Challenge (#423).
const props = defineProps<{
  /** The Challenge the menu acts on */
  challenge: ChallengeRow;
}>();

const winnieStore = useWinnieStore();
const clock = useSurfaceClock();

/** Takes the Counter away, at once. */
async function removeCounter() {
  try {
    const updated = await $fetch(`/api/challenges/${props.challenge.id}/counter`, {
      method: "PATCH",
      body: { op: "target", target: null },
    });
    winnieStore.replaceChallenge(updated);
  }
  catch (error) {
    toastApiError(error);
  }
}

/**
 * Pins or unpins the Challenge.
 * @param pinned the new pin
 */
async function pin(pinned: boolean) {
  try {
    const updated = await $fetch(`/api/challenges/${props.challenge.id}`, {
      method: "PATCH",
      body: { pinned },
    });
    winnieStore.replaceChallenge(updated);
  }
  catch (error) {
    toastApiError(error);
  }
}

/** Stops the Challenge Timer and sets it to zero: the row reads as never started. */
async function resetTimer() {
  try {
    await $fetch(`/api/challenges/${props.challenge.id}/timer`, {
      method: "POST",
      body: { action: "reset" },
    });
    winnieStore.resetChallengeTimer(props.challenge.id);
    useToast().success("Timer reset");
  }
  catch (error) {
    toastApiError(error);
  }
}

/** Puts a fresh copy directly below the Challenge; a Challenge Quota's refusal says when to try again. */
async function duplicate() {
  try {
    const copy = await $fetch(`/api/challenges/${props.challenge.id}/duplicate`, { method: "POST" });
    winnieStore.insertDuplicateChallenge(copy);
  }
  catch (error) {
    const quota = duplicateRefusalMessage(error, clock.now.value);
    if (quota)
      useToast().error(quota);
    else
      toastApiError(error);
  }
}

/** Deletes the Challenge at once (today's, until #423 asks first). */
async function remove() {
  try {
    const deleted = await $fetch(`/api/challenges/${props.challenge.id}`, { method: "DELETE" });
    if (deleted)
      winnieStore.removeChallenge(deleted);
  }
  catch (error) {
    toastApiError(error);
  }
}
</script>

<template>
  <ChallengeOverflowMenu
    :challenge="challenge"
    @edit="winnieStore.startEdit(challenge.id)"
    @add-counter="winnieStore.startEdit(challenge.id, 'target')"
    @remove-counter="removeCounter"
    @pin="pin"
    @reset-timer="resetTimer"
    @duplicate="duplicate"
    @delete="remove"
  />
</template>
