<script setup lang="ts">
import type { ChallengeRow as Challenge } from "~/stores/winnies";
import { winnieState } from "#shared/utils/mood";

// The Workspace's Challenge row: the store and the requests around the presentational `ChallengeRow`. Today's Counter
// and editor fill their slots until their own tickets (#417, #419); the menu is the Workspace's (#418).
const props = defineProps<{
  /** The Challenge the row shows */
  challenge: Challenge;
}>();

const winnieStore = useWinnieStore();
const { currentWinnie, editingChallengeId, challengesBeingToggled } = storeToRefs(winnieStore);

const state = computed(() => currentWinnie.value
  ? winnieState(currentWinnie.value)
  : "not-started");
const isEditing = computed(() => editingChallengeId.value === props.challenge.id);
const isTogglingTimer = computed(() => challengesBeingToggled.value.has(props.challenge.id));
</script>

<template>
  <ChallengeRow
    :challenge="challenge"
    :winnie-state="state"
    :busy="isTogglingTimer"
    @play="winnieStore.toggleChallengeTimer(challenge.id)"
    @win="winnieStore.toggleWin(challenge.id)"
  >
    <template v-if="challenge.target > 0" #counter>
      <!-- Today's pill stacks its parts; on the row it lies flat until #417 brings the handoff's Counter. -->
      <ChallengeCounter :challenge="challenge" class="flex items-center" />
    </template>
    <template #menu>
      <WorkspaceChallengeMenu :challenge="challenge" />
    </template>
    <template v-if="isEditing" #editor>
      <ChallengeNameEditor :challenge="challenge" class="col-span-3" />
    </template>
  </ChallengeRow>
</template>
