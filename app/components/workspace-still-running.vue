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

/** The dialog was opened for the question that is asked now: a person who closes it is not asked again by the next tick. */
let opened = false;

/**
 * Whether another dialog is open. The question waits for it: it would take the focus out of a field being typed in.
 * @returns true while one is
 */
function anotherDialogOpen(): boolean {
  return document.querySelector("dialog[open]") !== null;
}

/**
 * Shows or drops the question, on every tick: the question comes once the rule asks and no other dialog is open, and
 * goes as soon as the tab learns that it was answered, a Challenge Timer started or the Winnie was paused.
 */
function follow() {
  if (!asks.value) {
    opened = false;
    modal.value?.close();
    return;
  }
  if (opened || !modal.value || anotherDialogOpen())
    return;
  opened = true;
  modal.value.open();
}

// Not before the mount: the dialog is a browser's, and the server asks nothing.
onMounted(() => watch([asks, clock.now], follow, { immediate: true }));

/** The dialog has closed. While the question still asks, a person closed it (Esc, the scrim, the close button): Keep running. */
function closed() {
  if (asks.value)
    void winnieStore.keepRunning();
}
</script>

<template>
  <WinnieStillRunningModal
    ref="modal"
    :name="shown.name"
    :alone-since="shown.aloneSince"
    :now="clock.now.value"
    @pause="winnieStore.pauseStillRunning()"
    @keep="winnieStore.keepRunning()"
    @closed="closed"
  />
</template>
