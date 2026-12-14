<script setup lang="ts">
import type { RowWinners } from "~/utils/players";
import { chipsOverlap } from "~/utils/players";

// A Won Challenge's Winners on its row (spec #791 stories 31–36, #799): who stood on it at the Won, by the names they had
// then, as greyed Player chips in the record's order, or the greyed All chip when All won it, whose disc keeps the
// colours of the Winners still on the team (`winnersOn`). On the Workspace's rows and the Shared View's alike, where a
// row's chips stand. Read-only: no menu, no drag, no hover lift and no tooltip; the Players themselves are back on the
// Bench. One group named "Winners", each chip a picture named by the name of the Won ("All Players" for All). Desktop:
// 30px chips 6px apart, from the sixth on overlapping in a 16px step, as the other chips; phone: a wrapping line of 30px
// chips 8px apart (they are no targets).
const props = defineProps<{
  /** The Challenge's Winners */
  winners: RowWinners;
}>();

// From the sixth chip on, they all overlap (desktop).
const overlap = computed(() => chipsOverlap(props.winners.all, props.winners.players.length));
</script>

<template>
  <div
    data-winners
    role="group"
    :aria-label="$t('common.winners')"
    class="flex min-w-0 items-center max-sm:flex-wrap max-sm:gap-2"
    :class="overlap ? undefined : 'sm:gap-1.5'"
  >
    <span
      v-if="winners.all"
      role="img"
      :aria-label="$t('workspace.bench.allName')"
      class="flex"
    >
      <UiAllChip :colours="winners.colours" greyed />
    </span>
    <template v-else>
      <span
        v-for="(player, index) in winners.players"
        :key="index"
        role="img"
        :aria-label="player.name"
        class="flex"
        :class="overlap && index > 0 && 'sm:-ms-3.5'"
      >
        <UiPlayerChip :initials="player.initials" greyed />
      </span>
    </template>
  </div>
</template>
