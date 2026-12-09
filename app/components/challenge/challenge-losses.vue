<script setup lang="ts">
import type { ChallengeRow } from "~/stores/winnies";

// The Challenge row's Loss counter (#619): `UiLossCounter` on the store. A press records one Loss at once, says so in
// the Workspace's live region and shows the toast whose Undo takes it back, the one way down, and says that at once too.
// A refused Loss goes back, its toast goes, and the API error toast says why; so does a refused Undo. Locked while the
// Challenge is Won.
const props = defineProps<{
  /** The Challenge the Losses are for */
  challenge: ChallengeRow;
  /** Its Winnie is Given up: the counter is off (spec #165). */
  disabled?: boolean;
}>();

const winnieStore = useWinnieStore();
const toast = useToast();
const { announce } = useLiveRegion();
const { t } = useI18n();

/**
 * Records a Loss, with its toast and its announcement, and its Undo with its own announcement.
 */
async function record() {
  const { id, game } = props.challenge;
  const count = props.challenge.losses + 1;
  const shown = toast.info(t("workspace.losses.recorded", { game, count }), {
    label: t("workspace.losses.undo"),
    run: () => {
      const taking = winnieStore.undoLoss(id);
      // The Undo shows at once, as the Loss did, and is said at once
      const after = winnieStore.challenges.find(c => c.id === id);
      if (after)
        announce(t("workspace.live.lossUndone", { game, count: after.losses }));
      return taking;
    },
  });
  announce(t("workspace.live.lossRecorded", { game, count }));
  await winnieStore.recordLoss(id, (error) => {
    toast.dismiss(shown);
    toastApiError(error);
  });
}
</script>

<template>
  <UiLossCounter
    :losses="challenge.losses"
    :subject="challenge.game"
    :locked="challenge.status === 'won'"
    :disabled="disabled"
    @record="record"
  />
</template>
