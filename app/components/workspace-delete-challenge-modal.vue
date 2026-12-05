<script setup lang="ts">
import type { ChallengeRow } from "~/stores/winnies";
import { deleteCompletes } from "~/utils/delete-challenge";

// The container of the Delete Challenge modal (#423): one per list, opened by a row's menu. It reads the Winnie from the
// store when it opens and tells the presentational `ChallengeDeleteChallengeModal` what to ask. A confirm closes it at once
// (#524): the list deletes once the modal has closed (`confirmed`), so the row leaves and the focus can move to a row.
const emit = defineEmits<{
  /** The Owner confirmed the delete and the modal has closed: the Challenge to delete. */
  confirmed: [id: string];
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
// The Challenge whose delete was confirmed, handed to the list once the modal has closed.
let confirmed: string | null = null;

/** Closes at once, without waiting for the server: the list deletes. */
function confirmDelete() {
  if (!shown.value)
    return;
  confirmed = shown.value.id;
  modal.value?.close();
}

/** The leave has played: the list takes the confirmed row out. */
function onClosed() {
  const id = confirmed;
  confirmed = null;
  if (id)
    emit("confirmed", id);
}

defineExpose({
  /**
   * Asks before deleting the Challenge.
   * @param challenge the Challenge to delete
   */
  open: (challenge: ChallengeRow) => {
    confirmed = null;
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
