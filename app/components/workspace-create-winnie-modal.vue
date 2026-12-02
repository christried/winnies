<script setup lang="ts">
// The container of Create Winnie (#398): the form wired to the product (`useCreateWinnie`), drawn by `CreateWinnieModal`.
// The nav opens it through `open()`; it closes itself once the Winnie is created and selected.

const emit = defineEmits<{
  /** Emitted once the server has created the Winnie and it is the current one. */
  created: [];
}>();

const modal = useTemplateRef("modal");

const form = useCreateWinnie(() => {
  modal.value?.close();
  emit("created");
});
const { name, error, refusals, formError, pending, quota } = form;

defineExpose({
  open: () => {
    form.reset();
    modal.value?.open();
  },
  close: () => modal.value?.close(),
});
</script>

<template>
  <WinnieCreateWinnieModal
    ref="modal"
    :name="name"
    :error="error"
    :refusals="refusals"
    :form-error="formError"
    :pending="pending"
    :quota="quota"
    @update:name="form.input"
    @submit="form.submit"
  />
</template>
