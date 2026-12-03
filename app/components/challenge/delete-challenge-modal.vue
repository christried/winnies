<script setup lang="ts">
import { DELETE_CHALLENGE_ERROR, deleteChallengeBody } from "~/utils/delete-challenge";

// The Delete Challenge modal (#423): the look of Delete Winnie's frames 14a to 14c on R2's modal, with #187's copy, and the
// "Delete and complete" variant when the delete would complete the Winnie. Presentational: the container
// (`WorkspaceDeleteChallengeModal`) deletes and says whether it is `pending` or has `failed`, so the stories render every
// state without the store.
const props = defineProps<{
  /** The Challenge's game, in the title */
  game: string;
  /** The Challenge has a Counter, which goes with it */
  counter: boolean;
  /** The delete completes the Winnie: its name, for the variant's body and its button */
  completes?: string;
  /** The delete is in flight: "Deleting…", and Esc, the scrim and Cancel do nothing */
  pending?: boolean;
  /** The last delete failed and removed nothing: the error shows and the action reads Try again */
  failed?: boolean;
}>();

const emit = defineEmits<{
  /** Delete Challenge, Delete and complete or Try again was pressed */
  confirm: [];
  /** The modal has played its leave and given the focus back */
  closed: [];
}>();

const modal = useTemplateRef("modal");
const body = computed(() => deleteChallengeBody(props.counter, props.completes));
const action = computed(() => {
  if (props.failed)
    return "Try again";
  return props.completes === undefined
    ? "Delete Challenge"
    : "Delete and complete";
});
const error = DELETE_CHALLENGE_ERROR;

defineExpose({
  open: () => modal.value?.open(),
  close: () => modal.value?.close(),
});
</script>

<template>
  <UiModal
    ref="modal"
    :title="`Delete ${game}?`"
    icon="delete"
    :action-label="action"
    busy-label="Deleting…"
    destructive
    :pending="pending"
    @action="emit('confirm')"
    @closed="emit('closed')"
  >
    <p class="m-0">
      {{ body }}
    </p>
    <!-- The handoff's error box (WinniesWorkspace, `data-merr`), as Delete Winnie's. It exists only after a failure, so its
         insert is announced. -->
    <div
      v-if="failed"
      role="alert"
      class="flex items-start gap-2.5 rounded-lg bg-danger-surface px-4 py-3.5 text-danger-text shadow-[0_0_0_2px_var(--color-danger)]"
    >
      <UiIcon name="error" fill />
      <span class="min-w-0 text-[15px] leading-[1.45] [font-weight:var(--font-weight-strong)] [text-wrap:pretty]">
        {{ error }}
      </span>
    </div>
  </UiModal>
</template>
