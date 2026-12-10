<script setup lang="ts">
import { PENDING_PLAYER, useWinnieStore } from "~/stores/winnies";

// The Workspace's Bench (spec #481): `PlayerBench` bound to the shown Winnie, only while it has Players on. Switching
// Players off hides it and keeps the team. On a Given up Winnie it shows the team and takes no change (spec #165).
const winnieStore = useWinnieStore();
const winnie = computed(() => winnieStore.currentWinnie);
const players = computed(() => (winnie.value?.players ?? []).map(player => ({
  ...player,
  pending: player.id.startsWith(PENDING_PLAYER),
})));
const still = computed(() => winnie.value?.givenUpAt != null);
</script>

<template>
  <PlayerBench
    v-if="winnie?.playersOn"
    :players="players"
    :disabled="still"
    @add="name => winnieStore.addPlayer(name)"
    @rename="(playerId, name) => winnieStore.renamePlayer(playerId, name)"
    @remove="playerId => winnieStore.removePlayer(playerId)"
  />
</template>
