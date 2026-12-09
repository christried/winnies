<script setup lang="ts">
import type { ChallengeRow as Challenge } from "~/stores/winnies";
import { winnieState } from "#shared/utils/winnie-state";
import { playWon } from "~/utils/win-motion";

// The Workspace's Challenge row: the store and the requests around the presentational `ChallengeRow`. The Loss counter
// shows while the Winnie tracks Losses (#619), the Counter is the handoff's (#417), the menu the Workspace's (#418), the
// editor the edit card (#419), which a click on the game opens. On a Given up Winnie (spec #165) the slots' controls are
// off as the row's own are: the Loss counter, the Counter and the menu's items.
const props = defineProps<{
  /** The Challenge the row shows */
  challenge: Challenge;
}>();

const winnieStore = useWinnieStore();
const { currentWinnie, editingChallengeId, editingFocus, timerRequestsInFlight } = storeToRefs(winnieStore);

const m = useWinniesMotion();
const row = useTemplateRef("row");

const state = computed(() => currentWinnie.value
  ? winnieState(currentWinnie.value)
  : "not-started");
const still = computed(() => state.value === "given-up");
const isEditing = computed(() => editingChallengeId.value === props.challenge.id);
const isTogglingTimer = computed(() => timerRequestsInFlight.value.has(props.challenge.id));

// Whether the Challenge had a Note when its card opened: a save that gives it its first one pops the new note button.
let hadNote = false;
watch(isEditing, (editing) => {
  if (editing)
    hadNote = !!props.challenge.note;
}, { immediate: true });

/**
 * R12: once the card has closed on a save, the row's game hops (WW `saveEdit`). A first Note's button pops after it
 * (WorkspaceP6 `saveEdit`, frame 09a; #581).
 */
async function hopName() {
  await nextTick();
  const mid = row.value?.mid ?? null;
  m.hopText(mid?.querySelector<HTMLElement>("[data-name]") ?? null);
  if (!hadNote && props.challenge.note)
    m.pop(mid?.querySelector<HTMLElement>("[data-note-button]") ?? null, 1.5);
}

const holdRow = useRowHold();

/**
 * C01 on the row, which its list holds in its Group meanwhile: it travels once the jelly has squashed (#420). Mark Won
 * and the Counter's count that reaches the Target both start it, before the row shows the Won.
 */
function playWonMoment() {
  holdRow(props.challenge.id, playWon(m, row.value?.mid ?? null, row.value?.faceEl ?? null));
}

/**
 * Wins or un-wins the Challenge. The row changes at once, without waiting for the server (#521). A Won plays C01 on the
 * row and the list holds the row in its Group meanwhile: it travels once the jelly has squashed (#420). An un-win travels
 * at once. A refused change goes back the same way, with the store's toast. A press while one is in flight plays nothing.
 * @param next whether the Challenge is to be Won
 */
function win(next: boolean) {
  void winnieStore.toggleWin(props.challenge.id, next
    ? playWonMoment
    : undefined);
}
</script>

<template>
  <ChallengeRow
    ref="row"
    :challenge="challenge"
    :winnie-state="state"
    :busy="isTogglingTimer"
    @play="winnieStore.toggleChallengeTimer(challenge.id)"
    @win="win"
    @edit="winnieStore.startEdit(challenge.id)"
  >
    <template v-if="currentWinnie?.trackLosses" #losses>
      <ChallengeLosses :challenge="challenge" :disabled="still" />
    </template>
    <template v-if="challenge.target > 0" #counter>
      <ChallengeCounter
        :challenge="challenge"
        :disabled="still"
        @won="playWonMoment"
      />
    </template>
    <template #menu>
      <WorkspaceChallengeMenu :challenge="challenge" :disabled="still" />
    </template>
    <template v-if="isEditing" #editor="{ mood }">
      <WorkspaceChallengeEditCard
        :challenge="challenge"
        :mood="mood"
        :focus="editingFocus"
        @saved="hopName"
      />
    </template>
  </ChallengeRow>
</template>
