<script setup lang="ts">
// The container of an empty Winnie's Surprise (#859): the form wired to the product (`useFillWinnie`), drawn by
// `WinnieFillWinnieModal`. The empty state's offer opens it through `open()`; it closes itself once the Winnie is filled.

const modal = useTemplateRef("modal");

const form = useFillWinnie(() => modal.value?.close());

defineExpose({
  /** Opens it as new: nothing drawn, the Surprise open. */
  open: () => {
    form.reset();
    modal.value?.open();
  },
  close: () => modal.value?.close(),
});
</script>

<template>
  <WinnieFillWinnieModal ref="modal" :form />
</template>
