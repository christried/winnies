<script setup lang="ts">
import type WinnieSummary from "~/components/winnie/winnie-summary.vue";
import { winnieStateSentence } from "~/utils/live-sentences";
import { isWonNews } from "~/utils/won-news";

// The container of the Winnie's summary (#412): the store and the clock in, the rename (the store's, shown at once,
// #523), Start or Pause Winnie and a Given up Winnie's Pick up again (spec #165) out. `WinnieSummary` draws. A Won makes Winniebert Cheer, and the live region says when the Winnie starts,
// pauses or becomes Complete, whatever caused it (the summary's button, a Challenge's play or Won, another device's
// change).

const winnieStore = useWinnieStore();
const { currentWinnie, wonCount, totalCount, renaming, renameError, renameDraft, timerInFlight, takenBack } = storeToRefs(winnieStore);
const clock = useSurfaceClock();
const { announce } = useLiveRegion();
const { t } = useI18n();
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

// Every Won of the shown Winnie Cheers (a switch of Winnie is not a Won, and neither is a row that is Won again because
// a refused un-win was put back). Winniebert itself lets Party win over it.
watch(() => [currentWinnie.value?.id, wonCount.value, takenBack.value] as const, ([id, won, back], [prevId, prevWon, prevBack]) => {
  if (id === prevId && isWonNews({ won: prevWon, takenBack: prevBack }, { won, takenBack: back }))
    void summary.value?.cheer();
});

// The live region follows the Winnie state of the shown Winnie. A state that returns because a refused change was put
// back is not said: the toast says that (a refused un-win of a Complete Winnie is not Complete anew).
watch(() => [currentWinnie.value?.id, state.value, takenBack.value] as const, ([id, next, back], [prevId, prev, prevBack]) => {
  if (id !== prevId || back !== prevBack)
    return;
  const sentence = winnieStateSentence(t, prev, next);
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
    :state="state"
    :mood="mood"
    :total="total"
    :won="wonCount"
    :challenge-count="totalCount"
    :rename-error="renameError"
    :rename-draft="renameDraft"
    :toggling="timerInFlight"
    @rename="winnieStore.rename($event)"
    @toggle="winnieStore.toggleTotalTimer()"
    @pick-up="winnieStore.pickUp()"
  >
    <template #menu>
      <WorkspaceWinnieMenu />
    </template>
  </WinnieSummary>
</template>
