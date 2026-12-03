<script setup lang="ts">
import type { DeletedChallenge } from "~/composables/use-delete-challenge";
import type { ChallengeRow } from "~/stores/winnies";
import { deleteCompletes } from "~/utils/delete-challenge";

// The container of the Delete Challenge modal (#423): one per list, opened by a row's menu. It reads the Winnie from the
// store when it opens, deletes, and tells the presentational `ChallengeDeleteChallengeModal` whether the delete is in flight
// or has failed. The list takes the row out once the modal has closed (`deleted`), so the focus can move to a row.
const emit = defineEmits<{
  /** The server deleted the Challenge and the modal has closed: what the delete answered. */
  deleted: [answer: DeletedChallenge];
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
const deleting = ref(false);
const failed = ref(false);

// Read once on open: the modal shows the Challenge as it was asked about, also while it plays its leave.
const shown = ref<Asked | null>(null);
// The answer of a delete that succeeded, handed to the list once the modal has closed.
let answer: DeletedChallenge | null = null;

/** Deletes the Challenge, then closes. A failure removes nothing and offers Try again. */
async function confirmDelete() {
  if (!shown.value || deleting.value)
    return;

  deleting.value = true;
  failed.value = false;

  const { id } = shown.value;
  try {
    const deleted = await $fetch(`/api/challenges/${id}`, { method: "DELETE" });
    answer = deleted ?? null;
  }
  catch {
    failed.value = true;
    return;
  }
  finally {
    deleting.value = false;
  }
  modal.value?.close();
}

/** The leave has played: the list takes the deleted row out. */
function onClosed() {
  const deleted = answer;
  answer = null;
  if (deleted)
    emit("deleted", deleted);
}

defineExpose({
  /**
   * Asks before deleting the Challenge.
   * @param challenge the Challenge to delete
   */
  open: (challenge: ChallengeRow) => {
    failed.value = false;
    answer = null;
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
    :pending="deleting"
    :failed="failed"
    @confirm="confirmDelete"
    @closed="onClosed"
  />
</template>
