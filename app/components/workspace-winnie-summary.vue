<script setup lang="ts">
import type WinnieSummary from "~/components/winnie/winnie-summary.vue";
import { livesLeft, runTimer } from "#shared/utils/gauntlet";
import { winnieStateSentence } from "~/utils/live-sentences";
import { isWonNews } from "~/utils/won-news";

// The container of the Winnie's summary (#412): the store and the clock in, the rename (the store's, shown at once,
// #523), Start or Pause Winnie and a Given up Winnie's Pick up again (spec #165) out. `WinnieSummary` draws. A Won makes Winniebert Cheer, and the live region says when the Winnie starts,
// pauses or becomes Complete, whatever caused it (the summary's button, a Challenge's play or Won, another device's
// change).

const winnieStore = useWinnieStore();
const { currentWinnie, wonCount, totalCount, renaming, renameError, renameDraft, timerInFlight, takenBack, changedElsewhere } = storeToRefs(winnieStore);
const clock = useSurfaceClock();
const { announce } = useLiveRegion();
const { t } = useI18n();
const summary = useTemplateRef<InstanceType<typeof WinnieSummary>>("summary");
const openRuns = useOpenRuns();

const state = computed(() => currentWinnie.value
  ? winnieState(currentWinnie.value)
  : "not-started");
const mood = computed(() => currentWinnie.value
  ? winniebertMood(currentWinnie.value, clock.now.value)
  : "ready");
// A Gauntlet's line under the name (spec #698): its Run and the Lives left of the pool
const gauntlet = computed(() => {
  const winnie = currentWinnie.value;
  if (winnie?.gameMode !== "gauntlet")
    return undefined;
  const { runNumber, lives, livesPerChallenge } = winnie;
  return {
    runNumber,
    lives,
    livesPerChallenge,
    left: livesLeft(winnie, winnie.challenges),
  };
});
const total = computed(() => ({
  accumulatedSeconds: currentWinnie.value?.totalAccumulatedSeconds ?? 0,
  runningSince: currentWinnie.value?.totalRunningSince ?? null,
}));
// A Gauntlet's Run by the Total Timer, from the Run's start (#735)
const run = computed(() => currentWinnie.value?.gameMode === "gauntlet"
  ? runTimer(total.value, currentWinnie.value.runStartSeconds)
  : undefined);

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

// A change from another device that changed the progress (#671), or gave the Winnie up or picked it up again (#722),
// rings the summary, waves the Total Timer's digits and flashes the progress bar, once the summary shows it. A later change that leaves the progress alone takes the ring
// away: under reduced motion it stays until then.
const ringed = ref<number | null>(null);
watch(changedElsewhere, (change) => {
  ringed.value = change?.summary
    ? change.key
    : null;
  if (change?.summary)
    summary.value?.highlight();
}, { flush: "post" });

/**
 * Lets the ring go once its fade has ended, unless a newer one has taken its place.
 * @param key the change the ring came with
 */
function faded(key: number) {
  if (ringed.value === key)
    ringed.value = null;
}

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
    :gauntlet="gauntlet"
    :run="run"
    :rename-error="renameError"
    :rename-draft="renameDraft"
    :toggling="timerInFlight"
    @rename="winnieStore.rename($event)"
    @toggle="winnieStore.toggleTotalTimer()"
    @pick-up="winnieStore.pickUp()"
    @runs="openRuns()"
  >
    <template #menu>
      <WorkspaceWinnieMenu />
    </template>
    <template v-if="ringed !== null" #highlight>
      <WorkspaceHighlight
        :key="ringed"
        place="summary"
        @done="faded(ringed)"
      />
    </template>
  </WinnieSummary>
</template>
