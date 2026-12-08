<script setup lang="ts">
// The container of Still running? (#622): it asks the shown Winnie's question when the pure rule says so
// (`asksStillRunning`, on the surface clock), and takes its answers to the store. Nothing here pauses anything by itself.
const winnieStore = useWinnieStore();
const { currentWinnie } = storeToRefs(winnieStore);
const clock = useSurfaceClock();
const modal = useTemplateRef("modal");

const asks = computed(() => currentWinnie.value !== null && asksStillRunning(currentWinnie.value, clock.now.value));

// What the question shows. It follows the Winnie while it asks, and keeps its last words while the dialog leaves.
const shown = ref({
  name: "",
  aloneSince: new Date(0).toISOString(),
});
watchEffect(() => {
  const winnie = currentWinnie.value;
  if (asks.value && winnie?.totalAloneSince)
    shown.value = { name: winnie.name, aloneSince: winnie.totalAloneSince };
});

// When the dialog opens and closes, and what a person's close answers (`stillRunningQuestion`).
const question = stillRunningQuestion({
  open: () => modal.value?.open(),
  close: () => modal.value?.close(),
  keepRunning: () => void winnieStore.keepRunning(),
  anotherDialogOpen: () => document.querySelector("dialog[open]") !== null,
});

// Not before the mount: the dialog is a browser's, and the server asks nothing.
onMounted(() => watch([asks, clock.now], () => {
  if (modal.value)
    question.follow(asks.value);
}, { immediate: true }));
</script>

<template>
  <WinnieStillRunningModal
    ref="modal"
    :name="shown.name"
    :alone-since="shown.aloneSince"
    :now="clock.now.value"
    @pause="winnieStore.pauseStillRunning()"
    @keep="winnieStore.keepRunning()"
    @closed="question.closed(asks)"
  />
</template>
