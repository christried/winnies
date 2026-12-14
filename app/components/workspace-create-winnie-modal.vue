<script setup lang="ts">
// The container of Create Winnie (#398): the form wired to the product (`useCreateWinnie`), drawn by `CreateWinnieModal`.
// The nav, the add row and the welcome open it through `open()`; it closes itself once the Winnie is created and selected.
// The welcome opens it with the name in its field and takes the dialog's name back when it is cancelled (#793): `open()`
// resolves with that name once the dialog has closed, or with null once it created the Winnie.

const emit = defineEmits<{
  /** Emitted once the server has created the Winnie and it is the current one. */
  created: [];
}>();

const modal = useTemplateRef("modal");

/** Resolves the open's promise: with the name on a cancel, with null on a create. Null while closed. */
let handBack: ((name: string | null) => void) | null = null;

/**
 * Hands the open's outcome back once, to the caller that opened the dialog.
 * @param name the dialog's last name on a cancel, null after a create
 */
function settle(name: string | null) {
  const resolve = handBack;
  handBack = null;
  resolve?.(name);
}

const form = useCreateWinnie(() => {
  settle(null);
  modal.value?.close();
  emit("created");
});

defineExpose({
  /**
   * Opens Create Winnie, its field holding the name it is given.
   * @param name what the field starts with; none when left out
   * @returns the dialog's last name once it is cancelled, null once it created the Winnie
   */
  open: (name = ""): Promise<string | null> => {
    // Opened again before an earlier open came back: that one ends as if cancelled with nothing to give.
    settle(null);
    form.reset(name);
    modal.value?.open();
    return new Promise((resolve) => {
      handBack = resolve;
    });
  },
  close: () => modal.value?.close(),
});
</script>

<template>
  <WinnieCreateWinnieModal
    ref="modal"
    :form
    @closed="settle(form.name.value)"
  />
</template>
