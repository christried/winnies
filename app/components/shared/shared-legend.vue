<script setup lang="ts">
import type { SharedPlayer } from "~/utils/shared-view";

// The legend of the team on the Shared View (spec #481, #685; frames 30g and 30g-phone, 03-components.md
// `player-legend`): a raised card between the summary and the list, "Players", then every Player in the order added as
// their chip and full name. Desktop: one wrapping line; phone: two columns. No All: its chip says what it is. The chips
// are pictures; the name beside each says who it is. Presentational: the snapshot's team in.
defineProps<{
  /** The team, in the order added */
  players: readonly SharedPlayer[];
}>();

const headingId = useId();
</script>

<template>
  <section
    data-legend
    :aria-labelledby="headingId"
    class="box-border flex flex-col gap-3 rounded-[38px] bg-surface px-[22px] pt-[18px] pb-5 shadow-(--shadow-raised) max-sm:rounded-[30px] max-sm:px-4 max-sm:pt-3.5 max-sm:pb-4"
  >
    <h2 :id="headingId" class="m-0 [font-family:var(--font-display)] text-[19px] leading-[1.3] [font-weight:var(--font-weight-display)] text-text">
      {{ $t("shared.players.heading") }}
    </h2>
    <ul class="m-0 flex list-none flex-wrap gap-x-[22px] gap-y-3 p-0 max-sm:grid max-sm:grid-cols-2 max-sm:gap-x-3 max-sm:gap-y-2.5">
      <li
        v-for="player in players"
        :key="player.id"
        class="inline-flex min-w-0 items-center gap-[9px] font-body text-[15px] leading-[1.2] font-[800] text-text"
      >
        <UiPlayerChip :initials="player.initials" :colour="player.colour" />
        <span class="min-w-0 truncate">{{ player.name }}</span>
      </li>
    </ul>
  </section>
</template>
