<script setup lang="ts">
import { deleteChallengeBody } from "~/utils/delete-challenge";

// The Delete Challenge modal (#423): the look of Delete Winnie's frames 14a to 14c on R2's modal, with #187's copy, and the
// "Delete and complete" variant when the delete would complete the Winnie. Its confirm is held for a second, both forms,
// on the desktop and on a phone (spec #165, D45, 20c-phone), where it opens as a sheet (#674). Presentational: the container
// (`WorkspaceDeleteChallengeModal`) closes it on the confirm and the list deletes (#524), so the modal is never busy and
// shows no error: a refused delete brings the row back with the toast. The component tests render it without the store.
const props = defineProps<{
  /** The Challenge's game, in the title */
  game: string;
  /** The Challenge has a Counter, which goes with it */
  counter: boolean;
  /** The delete completes the Winnie: its name, for the variant's body and its button */
  completes?: string;
}>();

const emit = defineEmits<{
  /** Delete Challenge or Delete and complete was pressed */
  confirm: [];
  /** The modal has played its leave and given the focus back */
  closed: [];
}>();

const { t } = useI18n();
const modal = useTemplateRef("modal");
const body = computed(() => deleteChallengeBody(t, props.counter, props.completes));
const action = computed(() => t(props.completes === undefined
  ? "workspace.deleteChallenge.action"
  : "workspace.deleteChallenge.actionCompletes"));

defineExpose({
  open: () => modal.value?.open(),
  close: () => modal.value?.close(),
});
</script>

<template>
  <UiModal
    ref="modal"
    :title="t('workspace.deleteChallenge.title', { game })"
    icon="delete"
    :action-label="action"
    :busy-label="t('workspace.deleteChallenge.busy')"
    destructive
    hold
    sheet
    @action="emit('confirm')"
    @closed="emit('closed')"
  >
    <p class="m-0">
      {{ body }}
    </p>
  </UiModal>
</template>
