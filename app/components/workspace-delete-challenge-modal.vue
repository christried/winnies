<script setup lang="ts">
import type { ChallengeRow } from "~/stores/winnies";
import { deleteCompletes } from "~/utils/delete-challenge";

// The container of the Delete Challenge modal (#423): one per list, opened by a row's menu. It reads the Winnie from the
// store when it opens and tells the presentational `ChallengeDeleteChallengeModal` what to ask. A confirm closes it at once
// (#524) and tells the list at once too (`confirmed`), so the delete is sent for the Winnie it was confirmed on; the row
// leaves and the focus moves to a row once the modal has closed (`closed`).
const emit = defineEmits<{
  /** The Owner confirmed the delete: the Challenge to delete, and the modal's close, which the row's leave waits for. */
  confirmed: [id: string, closed: Promise<void>];
}>();

/** The Challenge the modal asks about, read when it opens. */
interface Asked {
  /** The Challenge's id */
  id: string;
  /** Its game, in the title */
  game: string;
  /** It has a Counter */
  counter: boolean;
  /** The delete completes the Winnie: its name */
  completes?: string;
}

const winnieStore = useWinnieStore();
const { challenges, currentWinnie } = storeToRefs(winnieStore);

const modal = useTemplateRef("modal");

// Read once on open: the modal shows the Challenge as it was asked about, also while it plays its leave.
const shown = ref<Asked | null>(null);
// Ends the wait of the confirmed delete's row for the modal's leave.
let closed: (() => void) | null = null;

// The Winnie it asks about. Once another is shown, its Winnie was deleted on another device (#669): it closes, as every
// dialog open for that Winnie does.
let askedOn: string | undefined;
watch(() => currentWinnie.value?.id, (id) => {
  if (id !== askedOn)
    modal.value?.close();
});

/** Closes at once, without waiting for the server: the list deletes. */
function confirmDelete() {
  if (!shown.value || closed)
    return;
  emit("confirmed", shown.value.id, new Promise<void>((resolve) => {
    closed = resolve;
  }));
  modal.value?.close();
}

/** The leave has played: the list takes the confirmed row out. */
function onClosed() {
  closed?.();
  closed = null;
}

defineExpose({
  /**
   * Asks before deleting the Challenge.
   * @param challenge the Challenge to delete
   */
  open: (challenge: ChallengeRow) => {
    // Opened again during the leave of a confirmed delete: that leave never ends, so its row leaves now.
    onClosed();
    askedOn = currentWinnie.value?.id;
    shown.value = {
      id: challenge.id,
      game: challenge.game,
      counter: challenge.target > 0,
      completes: deleteCompletes(challenge.id, challenges.value)
        ? currentWinnie.value?.name ?? ""
        : undefined,
    };
    modal.value?.open();
  },
});
</script>

<template>
  <ChallengeDeleteChallengeModal
    ref="modal"
    :game="shown?.game ?? ''"
    :counter="shown?.counter ?? false"
    :completes="shown?.completes"
    @confirm="confirmDelete"
    @closed="onClosed"
  />
</template>
