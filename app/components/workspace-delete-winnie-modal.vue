<script setup lang="ts">
// The container of the Delete Winnie modal (#400): it reads the current Winnie from the store, deletes it and tells the
// presentational `DeleteWinnieModal` whether the delete is in flight or has failed.
const emit = defineEmits<{
  /** Emitted once the server has deleted the Winnie successfully. */
  deleted: [];
}>();

const winnieStore = useWinnieStore();
const { currentWinnie, totalCount } = storeToRefs(winnieStore);

const { t } = useI18n();
const modal = useTemplateRef("modal");
const deleting = ref(false);
const failed = ref(false);

/** Deletes the current Winnie, then lets the store fall back. A failure removes nothing and offers Try again. */
async function confirmDelete() {
  if (!currentWinnie.value || deleting.value)
    return;

  deleting.value = true;
  failed.value = false;
  const { id, name } = currentWinnie.value;

  try {
    await $fetch(`/api/winnies/${id}`, { method: "DELETE" });
  }
  catch {
    failed.value = true;
    deleting.value = false;
    return;
  }

  // The Winnie is gone on the server, whatever happens next: a failed load of the Winnie the store falls back to gets
  // its own toast, and the modal still closes instead of staying on "Deleting…".
  try {
    await winnieStore.removeWinnie(id);
  }
  catch (error) {
    toastApiError(error);
  }
  finally {
    deleting.value = false;
  }
  emit("deleted");
  useToast().success(t("workspace.deleteWinnie.deleted", { name }));
}

// Read once on open: after the delete the store moves on to another Winnie while the modal still plays its leave.
const shownName = ref("");
const shownCount = ref(0);

defineExpose({
  open: () => {
    failed.value = false;
    shownName.value = currentWinnie.value?.name ?? "";
    shownCount.value = totalCount.value;
    modal.value?.open();
  },
  close: () => modal.value?.close(),
});
</script>

<template>
  <WinnieDeleteWinnieModal
    ref="modal"
    :name="shownName"
    :challenge-count="shownCount"
    :pending="deleting"
    :failed="failed"
    @confirm="confirmDelete"
  />
</template>
