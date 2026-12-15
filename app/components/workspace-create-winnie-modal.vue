<script setup lang="ts">
import type { CreateWinnieOutcome } from "~/composables/use-open-create-winnie";

// The container of Create Winnie (#398): the form wired to the product (`useCreateWinnie`), drawn by `CreateWinnieModal`.
// The nav, the add row and the welcome open it through `open()`; it closes itself once the Winnie is created and selected.
// The welcome opens it with the name in its field and takes the dialog's name back when it is cancelled (#793): `open()`
// resolves with how it ended once the dialog has closed (`CreateWinnieOutcome`).

const emit = defineEmits<{
  /** Emitted once the server has created the Winnie and it is the current one. */
  created: [];
}>();

const modal = useTemplateRef("modal");

/** Resolves the open's promise with how it ended. Null while closed. */
let handBack: ((outcome: CreateWinnieOutcome) => void) | null = null;

/**
 * Hands the open's outcome back once, to the caller that opened the dialog.
 * @param outcome created, or cancelled with the dialog's last name or none
 */
function settle(outcome: CreateWinnieOutcome) {
  const resolve = handBack;
  handBack = null;
  resolve?.(outcome);
}

const form = useCreateWinnie(() => {
  settle({ created: true });
  modal.value?.close();
  emit("created");
});

defineExpose({
  /**
   * Opens Create Winnie, its field holding the name it is given.
   * @param name what the field starts with; none when left out
   * @returns once the dialog has closed: how it ended
   */
  open: (name = ""): Promise<CreateWinnieOutcome> => {
    // Opened again before an earlier open came back: that one ends cancelled, with nothing to give.
    settle({ created: false });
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
    @closed="settle({ created: false, name: form.name.value })"
  />
</template>
