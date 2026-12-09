<script setup lang="ts">
// The container of the Give up dialog (spec #165): it reads the current Winnie's name from the store when it opens, and
// a held confirm gives the Winnie up through the store and closes the dialog at once: the give up shows at once (spec
// #517), and a refused one goes back with the toast. A Winnie switched away from meanwhile (deleted on another device,
// #669) closes it, as every dialog open for that Winnie does.
const winnieStore = useWinnieStore();
const { currentWinnie } = storeToRefs(winnieStore);

const modal = useTemplateRef("modal");

// Read once on open: the name stays as it was asked about while the dialog plays its leave.
const shownName = ref("");
let askedOn: string | undefined;
watch(() => currentWinnie.value?.id, (id) => {
  if (id !== askedOn)
    modal.value?.close();
});

/** Gives the Winnie up and closes at once. */
function confirm() {
  modal.value?.close();
  if (currentWinnie.value?.id === askedOn)
    void winnieStore.giveUp();
}

defineExpose({
  open: () => {
    askedOn = currentWinnie.value?.id;
    shownName.value = currentWinnie.value?.name ?? "";
    modal.value?.open();
  },
});
</script>

<template>
  <WinnieGiveUpModal
    ref="modal"
    :name="shownName"
    @confirm="confirm"
  />
</template>
