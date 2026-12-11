<script setup lang="ts">
import type { ChallengeRow } from "~/stores/winnies";
import { isResetLoss } from "#shared/utils/gauntlet";
import { lossSentences } from "~/utils/lives";

// The Challenge row's Loss counter (#619): `UiLossCounter` on the store. A press records one Loss at once, says so in
// the Workspace's live region and shows the toast whose Undo takes it back, the one way down, and says that at once too.
// A refused Loss goes back, its toast goes, and the API error toast says why; so does a refused Undo. Locked while the
// Challenge is Won. In a Gauntlet (spec #698, frame 25c) the toast and the announcements name the Lives left
// (`lossSentences`), and the Loss that would take the last Life, the Reset, shows no toast: the server refuses it until
// the Reset is built (#735), and the refusal's toast says so.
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
 * Records a Loss, with its toast and its announcement, and its Undo with its own announcement. Both show at once, as
 * the store predicts them, so their sentences read the Winnie after the change.
 */
async function record() {
  const { id } = props.challenge;
  const before = winnieStore.currentWinnie;
  const reset = before
    ? isResetLoss(before, before.challenges, id)
    : false;
  let shown: string | undefined;
  const recording = winnieStore.recordLoss(id, (error) => {
    if (shown !== undefined)
      toast.dismiss(shown);
    toastApiError(error);
  });
  const winnie = winnieStore.currentWinnie;
  if (winnie && !reset) {
    const said = lossSentences(winnie, id, t);
    shown = toast.info(said.recorded, {
      label: t("workspace.losses.undo"),
      run: () => {
        const taking = winnieStore.undoLoss(id);
        // The Undo shows at once, as the Loss did, and is said at once
        const after = winnieStore.currentWinnie;
        if (after)
          announce(lossSentences(after, id, t).undone);
        return taking;
      },
    });
    announce(said.announced);
  }
  await recording;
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
