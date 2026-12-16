<script setup lang="ts">
import type WinnieSummary from "~/components/winnie/winnie-summary.vue";
import { runTimer } from "#shared/utils/gauntlet";
import { winnieStateSentence } from "~/utils/live-sentences";
import { gauntletLine } from "~/utils/lives";
import { isWonNews } from "~/utils/won-news";

// The container of the Winnie's summary (#412): the store and the clock in, the rename (the store's, shown at once,
// #523), Start or Pause Winnie and a Given up Winnie's Pick up again (spec #165) out. `WinnieSummary` draws. A Won makes Winniebert Cheer, and the live region says when the Winnie starts,
// pauses or becomes Complete, whatever caused it (the summary's button, a Challenge's play or Won, another device's
// change).
//
// The Briefing (#766, frame 31c) shows as a panel across the summary under the fold rule (`useBriefingFold`): open while
// the Winnie is Not started, folded once it has started, unless the Owner opened or folded it on this page; another
// Winnie starts with the rule again. Its pencil and the Winnie menu's Add Briefing and Edit Briefing open the dialog.

const winnieStore = useWinnieStore();
const { currentWinnie, wonCount, totalCount, renaming, renameError, renameDraft, timerInFlight, takenBack, changedElsewhere } = storeToRefs(winnieStore);
const clock = useSurfaceClock();
const { announce } = useLiveRegion();
const { t } = useI18n();
const summary = useTemplateRef<InstanceType<typeof WinnieSummary>>("summary");
const openRuns = useOpenRuns();
const briefingModal = useTemplateRef("briefingModal");

const state = computed(() => currentWinnie.value
  ? winnieState(currentWinnie.value)
  : "not-started");
const mood = computed(() => currentWinnie.value
  ? winniebertMood(currentWinnie.value, clock.now.value)
  : "ready");
// A Gauntlet's line under the name (spec #698): its Run and the Lives left of the pool
const gauntlet = computed(() => currentWinnie.value?.gameMode === "gauntlet"
  ? gauntletLine(currentWinnie.value)
  : undefined);
const total = computed(() => ({
  accumulatedSeconds: currentWinnie.value?.totalAccumulatedSeconds ?? 0,
  runningSince: currentWinnie.value?.totalRunningSince ?? null,
}));
// A Gauntlet's Run by the Total Timer, from the Run's start (#735)
const run = computed(() => currentWinnie.value?.gameMode === "gauntlet"
  ? runTimer(total.value, currentWinnie.value.runStartSeconds)
  : undefined);

const briefing = useBriefingFold(() => state.value);
watch(() => currentWinnie.value?.id, () => briefing.forget());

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
  /**
   * The summary's part of the give-up moment (C06, spec #763): `useGiveUpMoment` plays it.
   * @param delay when the pill pops and Winniebert's breath starts, in ms from now
   * @returns nothing
   */
  sigh: (delay: number) => summary.value?.sigh(delay),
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
      <WorkspaceWinnieMenu @briefing="briefingModal?.open()" />
      <!-- Here, beside the menu's own dialogs, so the summary stays one root and takes the page's attributes. -->
      <WorkspaceBriefingModal ref="briefingModal" />
    </template>
    <template v-if="currentWinnie.briefing" #briefing>
      <!-- Keyed by the Winnie: another Winnie's panel is a new one, which shows its fold at once rather than easing to it. -->
      <UiBriefing
        :key="currentWinnie.id"
        variant="panel"
        class="w-full basis-full max-sm:col-span-2"
        :text="currentWinnie.briefing"
        :open="briefing.open.value"
        @toggle="briefing.toggle()"
      >
        <template #edit>
          <UiIconButton
            class="size-11!"
            icon="edit"
            variant="ghost"
            size="sm"
            :label="t('briefing.edit')"
            @click="briefingModal?.open()"
          />
        </template>
      </UiBriefing>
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
