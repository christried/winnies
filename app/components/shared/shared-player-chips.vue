<script setup lang="ts">
import type { SharedPlayer } from "~/utils/shared-view";
import { chipsOverlap } from "~/utils/players";

// A Shared View row's Players (spec #481, #685; frames 30g and 30g-phone, 03-components.md `player-chips`): the chips
// of the Players on its Challenge in the order they were put on, or the one All chip, All's disc in the team's colours
// (#798). Read-only, in the Broadcast
// Dialect: no menu, no drag, no hover lift and no tooltip. Each chip is a picture named by the full name ("All Players"
// for All). Desktop: 30px chips 6px apart, from the sixth on overlapping in a 16px step, as on the Workspace's rows;
// phone: a wrapping line of 30px chips 8px apart (they are no targets).
const props = defineProps<{
  /** The Players on the Challenge, in the order they were put on */
  players: readonly SharedPlayer[];
  /** The whole team plays it: the All chip in their place */
  all?: boolean;
  /** The team's colour indexes, in the order added: All's disc's slices (#798) */
  allColours?: readonly number[];
}>();

// From the sixth chip on, they all overlap (desktop).
const overlap = computed(() => chipsOverlap(props.all, props.players.length));
</script>

<template>
  <div
    data-shared-chips
    class="flex min-w-0 items-center max-sm:flex-wrap max-sm:gap-2"
    :class="overlap ? undefined : 'sm:gap-1.5'"
  >
    <span
      v-if="all"
      role="img"
      :aria-label="$t('workspace.bench.allName')"
      class="flex"
    >
      <UiAllChip :colours="allColours ?? []" />
    </span>
    <template v-else>
      <span
        v-for="(player, index) in players"
        :key="player.id"
        role="img"
        :aria-label="player.name"
        class="flex"
        :class="overlap && index > 0 && 'sm:-ms-3.5'"
      >
        <UiPlayerChip :initials="player.initials" :colour="player.colour" />
      </span>
    </template>
  </div>
</template>
