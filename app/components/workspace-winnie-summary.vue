<script setup lang="ts">
import type WinnieSummary from "~/components/winnie/winnie-summary.vue";
import { winnieStateSentence } from "~/utils/live-sentences";
import { renameOutcome } from "~/utils/winnie-name";

// The container of the Winnie's summary (#412): the store and the clock in, the rename's request and Start or Pause
// Winnie out. `WinnieSummary` draws. A Won makes Winniebert Cheer, and the live region says when the Winnie starts,
// pauses or becomes Complete, whatever caused it (the summary's button, a Challenge's play or Won, another device's
// change).

const winnieStore = useWinnieStore();
const { currentWinnie, wonCount, totalCount, runningCount, renaming, timerInFlight } = storeToRefs(winnieStore);
const clock = useSurfaceClock();
const { announce } = useLiveRegion();
const summary = useTemplateRef<InstanceType<typeof WinnieSummary>>("summary");

const state = computed(() => currentWinnie.value
  ? winnieState(currentWinnie.value)
  : "not-started");
const mood = computed(() => currentWinnie.value
  ? winniebertMood(currentWinnie.value, clock.now.value)
  : "ready");
const total = computed(() => ({
  accumulatedSeconds: currentWinnie.value?.totalAccumulatedSeconds ?? 0,
  runningSince: currentWinnie.value?.totalRunningSince ?? null,
}));

const renameSaving = ref(false);
const renameError = ref<string>();

// A rename closed or opened anew starts without the last one's message.
watch(renaming, () => {
  renameError.value = undefined;
});

/**
 * Takes the rename's text: an empty or unchanged name closes it silently, one past the limit is refused in place, and
 * a new one is sent. A failed save keeps the rename open with its error, so the Owner can try again.
 * @param draft what the rename asked to save
 */
async function rename(draft: string) {
  const winnie = currentWinnie.value;
  if (!winnie)
    return;
  const outcome = renameOutcome(draft, winnie.name);
  if (outcome.action === "cancel") {
    renaming.value = false;
    return;
  }
  if (outcome.action === "refuse") {
    renameError.value = outcome.message;
    return;
  }
  renameSaving.value = true;
  renameError.value = undefined;
  try {
    const updated = await $fetch(`/api/winnies/${winnie.id}`, {
      method: "PATCH",
      body: { name: outcome.name },
    });
    winnieStore.replaceWinnie(updated);
    renaming.value = false;
  }
  catch (error) {
    renameError.value = apiErrorMessage(error);
  }
  finally {
    renameSaving.value = false;
  }
}

// Every Won of the shown Winnie Cheers (a switch of Winnie is not a Won). Winniebert itself lets Party win over it.
watch(() => [currentWinnie.value?.id, wonCount.value] as const, ([id, won], [prevId, prevWon]) => {
  if (id === prevId && won > prevWon)
    void summary.value?.cheer();
});

// The live region follows the Winnie state of the shown Winnie.
watch(() => [currentWinnie.value?.id, state.value] as const, ([id, next], [prevId, prev]) => {
  if (id !== prevId)
    return;
  const sentence = winnieStateSentence(prev, next);
  if (sentence)
    announce(sentence);
});

defineExpose({
  /**
   * The summary's part of the first Complete's burst (C02, #425): `useCompletion` plays it.
   * @returns nothing
   */
  celebrate: () => summary.value?.celebrate(),
});
</script>

<template>
  <WinnieSummary
    v-if="currentWinnie"
    ref="summary"
    v-model:renaming="renaming"
    :name="currentWinnie.name"
    :created-at="currentWinnie.createdAt"
    :state="state"
    :mood="mood"
    :total="total"
    :won="wonCount"
    :challenge-count="totalCount"
    :running-count="runningCount"
    :rename-saving="renameSaving"
    :rename-error="renameError"
    :toggling="timerInFlight"
    @rename="rename"
    @toggle="winnieStore.toggleTotalTimer()"
  >
    <template #menu>
      <WorkspaceWinnieMenu />
    </template>
  </WinnieSummary>
</template>
