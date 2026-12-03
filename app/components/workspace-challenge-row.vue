<script setup lang="ts">
import type { ChallengeRow as Challenge } from "~/stores/winnies";
import { winnieState } from "#shared/utils/mood";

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
</script>

<template>
  <ChallengeRow
    ref="row"
    :challenge="challenge"
    :winnie-state="state"
    :busy="isTogglingTimer"
    @play="winnieStore.toggleChallengeTimer(challenge.id)"
    @win="winnieStore.toggleWin(challenge.id)"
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
