<script setup lang="ts">
import { useWinnieStore } from "~/stores/winnies";
import { ALL } from "~/utils/players";

// The Workspace's Bench (spec #481): `PlayerBench` bound to the shown Winnie, only while it has Players on. Switching
// Players off hides it and keeps the team. On a Given up Winnie it shows the team and takes no change (spec #165).
// Who plays what (#683): the seats are the Players on no Challenge (`useTeam().bench`: none while All is on one under
// the one-Challenge rule, #798); Put on… and a seat's drag put one on a Challenge (`useTeam().put`, which says so in the
// live region; `usePlayerDrag`, which the Workspace page provides). All and "several at once" (#684): the All seat from
// 2 Players, and Put on…'s check boxes.
const winnieStore = useWinnieStore();
const winnie = computed(() => winnieStore.currentWinnie);
const team = useTeam();
const drag = usePlayerDrag();
const playing = computed(() => team.players.value
  .filter(p => !team.bench.value.includes(p))
  .map(p => p.id));

const allAt = computed(() => team.placesOf(ALL));
// A seat's press may carry its Player, or All
const { ghost, press } = useChipPress(
  () => null,
  who => who === ALL
    ? ALL
    : team.players.value.find(p => p.id === who),
  () => team.givenUp.value,
);
</script>

<template>
  <PlayerBench
    v-if="winnie?.playersOn"
    :players="team.players.value"
    :playing="playing"
    :places="team.places.value"
    :all-at="allAt"
    :several="team.several.value"
    :disabled="team.givenUp.value"
    :ghost="ghost"
    :drop-target="drag?.landing.value?.kind === 'bench'"
    @add="name => winnieStore.addPlayer(name)"
    @rename="(playerId, name) => winnieStore.renamePlayer(playerId, name)"
    @remove="playerId => winnieStore.removePlayer(playerId)"
    @put="team.put"
    @press="press"
  />
</template>
