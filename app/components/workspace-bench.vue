<script setup lang="ts">
import { useWinnieStore } from "~/stores/winnies";

// The Workspace's Bench (spec #481): `PlayerBench` bound to the shown Winnie, only while it has Players on. Switching
// Players off hides it and keeps the team. On a Given up Winnie it shows the team and takes no change (spec #165).
// Who plays what (#683): the seats are the Players on no Challenge; Put on… and a seat's drag put one on a Challenge
// (`useTeam().put`, which says so in the live region; `usePlayerDrag`, which the Workspace page provides).
const winnieStore = useWinnieStore();
const winnie = computed(() => winnieStore.currentWinnie);
const team = useTeam();
const drag = usePlayerDrag();
const playing = computed(() => team.players.value
  .filter(p => !team.bench.value.includes(p))
  .map(p => p.id));
const ghost = computed(() => drag?.held.value?.from === null
  ? drag.held.value.player.id
  : null);

/**
 * A pointer went down on a seat: it may drag the Player.
 * @param playerId whose seat
 * @param event the pointer going down
 */
function press(playerId: string, event: PointerEvent) {
  const player = team.players.value.find(p => p.id === playerId);
  if (player && !team.still.value)
    drag?.press(player, null, event);
}
</script>

<template>
  <PlayerBench
    v-if="winnie?.playersOn"
    :players="team.players.value"
    :playing="playing"
    :places="team.places.value"
    :disabled="team.still.value"
    :ghost="ghost"
    :drop-target="drag?.landing.value?.kind === 'bench'"
    @add="name => winnieStore.addPlayer(name)"
    @rename="(playerId, name) => winnieStore.renamePlayer(playerId, name)"
    @remove="playerId => winnieStore.removePlayer(playerId)"
    @put="team.put"
    @press="press"
  />
</template>
