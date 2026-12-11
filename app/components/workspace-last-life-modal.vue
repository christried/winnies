<script setup lang="ts">
import type { LastLifeDialog } from "~/utils/reset";
import { livesLeft } from "#shared/utils/gauntlet";
import { lastLifeDialog } from "~/utils/reset";

// The container of the last-Life dialog (#735): it reads the Gauntlet from the store when it opens, and a held "End Run
// N" confirms the Reset through the store and closes the dialog at once: the Reset shows at once (spec #517), and a
// refused one goes back with the toast. Cancel does nothing. A Winnie switched away from meanwhile closes it, as every
// dialog open for that Winnie does.
const winnieStore = useWinnieStore();
const { currentWinnie } = storeToRefs(winnieStore);
const { t } = useI18n();

const modal = useTemplateRef("modal");

/** What the dialog shows: read once on open, so the words stay as they were asked about while it plays its leave. */
interface Shown {
  /** The dialog's words, from `lastLifeDialog` */
  words: LastLifeDialog;
  /** The Lives of a Run */
  lives: number;
  /** The Lives left before the Loss */
  left: number;
}
const shown = ref<Shown>({
  words: {
    title: "",
    body: "",
    undoable: "",
    resets: [],
    stays: [],
    action: "",
  },
  lives: 1,
  left: 1,
});
let askedOn: string | undefined;
let challengeId: string | undefined;
watch(() => currentWinnie.value?.id, (id) => {
  if (id !== askedOn)
    modal.value?.close();
});

/** Confirms the Reset and closes at once. */
function confirm() {
  modal.value?.close();
  if (challengeId && currentWinnie.value?.id === askedOn)
    void winnieStore.confirmReset(challengeId);
}

defineExpose({
  /**
   * Opens the dialog for the Challenge whose Loss would take the last Life.
   * @param id the Challenge
   */
  open: (id: string) => {
    const winnie = currentWinnie.value;
    if (!winnie)
      return;
    askedOn = winnie.id;
    challengeId = id;
    shown.value = {
      words: lastLifeDialog(winnie, t),
      lives: winnie.lives,
      left: livesLeft(winnie, winnie.challenges, id),
    };
    modal.value?.open();
  },
});
</script>

<template>
  <ChallengeLastLifeModal
    ref="modal"
    v-bind="shown"
    @confirm="confirm"
  />
</template>
