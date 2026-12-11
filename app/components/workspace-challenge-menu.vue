<script setup lang="ts">
import type { ChallengeRow } from "~/stores/winnies";
import { playsInOrder } from "#shared/utils/gauntlet";
import { duplicateRefusalMessage } from "~/utils/duplicate-challenge";

// The Workspace's Challenge menu (#418): the requests and the store around the presentational `ChallengeOverflowMenu`.
// Edit opens the edit card (#419), and so does Add counter, with the Target focused: it no longer sets a Target of 1.
// Remove counter stays one press. Delete asks first, in the list's Delete Challenge modal (#423). The store knows which
// menu is open: a poll that finds its Challenge deleted on another device says so as the row leaves (#669).
const props = defineProps<{
  /** The Challenge the menu acts on */
  challenge: ChallengeRow;
  /** Its Winnie is Given up: every item is off (spec #165). */
  disabled?: boolean;
}>();

const winnieStore = useWinnieStore();
const { currentWinnie } = storeToRefs(winnieStore);
// In order (#739) offers no Pin
const pinOffered = computed(() => !currentWinnie.value || !playsInOrder(currentWinnie.value));
const clock = useSurfaceClock();
const { t } = useI18n();
const showDuplicate = useShowDuplicate();

// Remove counter, Pin, Unpin and Reset timer show at once through the store's optimistic write (#522), and a failure
// goes back with the toast.

/**
 * Puts a fresh copy directly below the Challenge, sliding in from on top of it (the list's R15); a Challenge Quota's
 * refusal says when to try again.
 */
async function duplicate() {
  try {
    const copy = await $fetch(`/api/challenges/${props.challenge.id}/duplicate`, { method: "POST" });
    showDuplicate(copy, props.challenge.id);
  }
  catch (error) {
    const quota = duplicateRefusalMessage(error, clock.now.value, t);
    if (quota)
      useToast().error(quota);
    else
      toastApiError(error);
  }
}

const askDelete = useDeleteChallenge();
</script>

<template>
  <ChallengeOverflowMenu
    :challenge="challenge"
    :disabled="disabled"
    :pin-offered="pinOffered"
    @edit="winnieStore.startEdit(challenge.id)"
    @add-counter="winnieStore.startEdit(challenge.id, 'target')"
    @edit-note="winnieStore.startEdit(challenge.id, 'note')"
    @remove-counter="winnieStore.removeCounter(challenge.id)"
    @pin="(pinned: boolean) => winnieStore.pinChallenge(challenge.id, pinned)"
    @reset-timer="winnieStore.resetChallengeTimer(challenge.id)"
    @duplicate="duplicate"
    @delete="askDelete(challenge)"
    @toggle="open => winnieStore.menuToggled(challenge.id, open)"
  />
</template>
