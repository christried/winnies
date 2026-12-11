<script setup lang="ts">
import type { Language } from "#shared/constants";
import type { OverlayRowTeam } from "~/utils/overlay-look/players";
import { overlayPlayerFill } from "~/utils/overlay-look/players";

// A row's Players on the Overlay (#695, spec #477 story 24; frame 29e, the kit's `.ov-players`): under the game and its
// Win Condition, the chips of the Players on its Challenge in the order they were put on, or the one All pill. Read-only:
// no hover, no drag, no tooltip. A chip is 34px with 14px initials in the Overlay's display face, on the Player's colour
// deepened for 7:1 (`--ov-player-N`), with the Player ring and a 3px lip in the fill's darker shade. Chips stand 6px
// apart; from the sixth on they all overlap by 14px, as on the Workspace's and the Shared View's rows (#481, #743),
// where the kit overlaps only the sixth and later. All is a pill on the row's colour, the twelve colours' dot and the
// word, with the border's ring and the card's lip. Each chip is a picture named by the full name ("All Players" for All),
// in the card's language.
const props = defineProps<{
  /** The row's Players, or All */
  team: OverlayRowTeam;
  /** The language its words are in: the card's (#545) */
  language: Language;
}>();

const t = useTranslateIn(() => props.language);
const overlap = computed(() => !props.team.all && props.team.players.length >= 6);
</script>

<template>
  <span
    data-overlay-players
    class="mt-1 flex min-w-0 items-center"
    :class="overlap ? undefined : 'gap-1.5'"
  >
    <span
      v-if="team.all"
      data-overlay-all
      role="img"
      :aria-label="t('workspace.bench.allName')"
      class="box-border inline-flex h-[34px] flex-none items-center gap-[5px] rounded-full bg-(--ov-row) pr-3 pl-1.5 font-body text-[15px] leading-none font-extrabold whitespace-nowrap text-(--ov-ink) [box-shadow:0_0_0_2px_var(--ov-border),0_3px_0_0_var(--ov-lip)]"
    >
      <span
        aria-hidden="true"
        class="size-[22px] flex-none rounded-full bg-[conic-gradient(var(--player-1)_0_30deg,var(--player-2)_0_60deg,var(--player-3)_0_90deg,var(--player-4)_0_120deg,var(--player-5)_0_150deg,var(--player-6)_0_180deg,var(--player-7)_0_210deg,var(--player-8)_0_240deg,var(--player-9)_0_270deg,var(--player-10)_0_300deg,var(--player-11)_0_330deg,var(--player-12)_0_360deg)] shadow-[0_0_0_2px_var(--color-player-ring)]"
      /><span aria-hidden="true">{{ t("workspace.bench.all") }}</span>
    </span>
    <template v-else>
      <span
        v-for="(player, index) in team.players"
        :key="player.id"
        data-overlay-chip
        role="img"
        :aria-label="player.name"
        class="inline-flex size-[34px] flex-none items-center justify-center rounded-full bg-(--pc-ov) font-display text-[14px] leading-none [font-weight:var(--font-weight-display)] tracking-[.02em] whitespace-nowrap text-(--player-ink) [box-shadow:0_0_0_2px_var(--color-player-ring),0_3px_0_0_var(--pc-ov-lip)]"
        :class="overlap && index > 0 && '-ms-3.5'"
        :style="{ '--pc-ov': overlayPlayerFill(player.colour), '--pc-ov-lip': `color-mix(in srgb, ${overlayPlayerFill(player.colour)} 60%, #000)` }"
      ><span aria-hidden="true">{{ player.initials }}</span></span>
    </template>
  </span>
</template>
