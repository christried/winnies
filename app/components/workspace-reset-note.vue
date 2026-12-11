<script setup lang="ts">
import { runIsPlayed } from "#shared/utils/gauntlet";
import { resetNote } from "~/utils/reset";

// The container of the Reset's note (#735): the store's last Reset of the open Gauntlet, made here or on another device,
// or brought back by a load while its Run is unplayed (#736).
// It comes with the Reset and says so in the live region, and goes once dismissed or once the next Run is played (a timer
// start, a Won, a Counter step or a Loss), as frame 25f has it. A Reset the server refused takes it away with the rest.
const winnieStore = useWinnieStore();
const { currentWinnie, lastReset } = storeToRefs(winnieStore);
const { announce } = useLiveRegion();
const { t } = useI18n();
const openRuns = useOpenRuns();

const shown = computed(() => {
  const reset = lastReset.value;
  return reset && reset.winnieId === currentWinnie.value?.id
    ? resetNote(reset, t)
    : null;
});

// The Reset is said once, when it comes (the note is no live region of its own); a note a load brought back is not news
watch(() => lastReset.value?.key, (key) => {
  if (key !== undefined && shown.value && !lastReset.value?.restored)
    announce(shown.value.announced);
});

// The next Run has been played: the note has done its work
watch(() => currentWinnie.value && runIsPlayed(currentWinnie.value), (played) => {
  if (played && lastReset.value)
    winnieStore.dismissReset();
});
</script>

<template>
  <WinnieResetNote
    v-if="shown"
    :note="shown"
    @runs="openRuns()"
    @dismiss="winnieStore.dismissReset()"
  />
</template>
