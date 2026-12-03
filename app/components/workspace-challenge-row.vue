<script setup lang="ts">
import type { ChallengeRow as Challenge } from "~/stores/winnies";
import { winnieState } from "#shared/utils/winnie-state";
import { playWon } from "~/utils/win-motion";

// The Workspace's Challenge row: the store and the requests around the presentational `ChallengeRow`. The Counter is
// the handoff's (#417), the menu the Workspace's (#418), the editor the edit card (#419), which a click on the game opens.
const props = defineProps<{
  /** The Challenge the row shows */
  challenge: Challenge;
}>();

const winnieStore = useWinnieStore();
const { currentWinnie, editingChallengeId, editingFocus, challengesBeingToggled } = storeToRefs(winnieStore);

const m = useWinniesMotion();
const row = useTemplateRef("row");

const state = computed(() => currentWinnie.value
  ? winnieState(currentWinnie.value)
  : "not-started");
const isEditing = computed(() => editingChallengeId.value === props.challenge.id);
const isTogglingTimer = computed(() => challengesBeingToggled.value.has(props.challenge.id));

/** R12: once the card has closed on a save, the row's game hops (WW `saveEdit`). */
async function hopName() {
  await nextTick();
  m.hopText(row.value?.mid?.querySelector<HTMLElement>("[data-name]") ?? null);
}

/**
 * Wins or un-wins the Challenge. A Won plays C01 on the row first, and the row moves once the jelly has squashed and the
 * server took it; the list plays the travel (#420). An un-win moves at once when the server took it. No toast either way.
 * @param next whether the Challenge is to be Won
 */
function win(next: boolean) {
  void winnieStore.toggleWin(props.challenge.id, next
    ? () => playWon(m, row.value?.mid ?? null, row.value?.faceEl ?? null)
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
    <template v-if="challenge.target > 0" #counter>
      <ChallengeCounter :challenge="challenge" />
    </template>
    <template #menu>
      <WorkspaceChallengeMenu :challenge="challenge" />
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
