<script setup lang="ts">
import type { Language } from "#shared/constants";
import type { OverlayRowTeam } from "~/utils/overlay-look/players";
import { overlayPlayerFill } from "~/utils/overlay-look/players";
import { chipsOverlap } from "~/utils/players";
import { winnerFill, winnerInk } from "~/utils/winner-colour";

// A row's Players on the Overlay (#695, spec #477 story 24; frame 29e, the kit's `.ov-players`): under the game and its
// Variant, the chips of the Players on its Challenge in the order they were put on, or the one All pill. Read-only:
// no hover, no drag, no tooltip. A chip is 34px with 14px initials in the Overlay's display face, on the Player's colour
// deepened for 7:1 (`--ov-player-N`), with the Player ring and a 3px lip in the fill's darker shade. Chips stand 6px
// apart; from the sixth on they all overlap by 14px, as on the Workspace's and the Shared View's rows (#481, #743),
// where the kit overlaps only the sixth and later. All is a pill on the row's colour, All's disc (#798: equal slices in
// the team's colours, deepened as the chips' are, in the order added) and the word, with the border's ring and the
// card's lip. Each chip is a picture named by the full name ("All Players" for All),
// in the card's language.
//
// A Won row shows its Winners there (#799, spec #791 story 36), as the Workspace and the Shared View do: one group named
// "Winners", chips by the names of the Won in their Players' deepened colours, faded toward the won row's surface under
// the colour deepened further (white on a dark card; 7:1, #855, `winnerFill`, `winnerInk`), with the ring and no lip;
// a removed Player's, whose colour is gone with them, on the won row's own surface in its won ink. Or All's pill on the
// row's colour, whose disc keeps the deepened colours of the Winners still on the team, faded the same way, with no lip.
const props = defineProps<{
  /** The row's Players, or All */
  team: OverlayRowTeam;
  /** The language its words are in: the card's (#545) */
  language: Language;
}>();

const t = useTranslateIn(() => props.language);
const overlap = computed(() => props.team.winners
  ? chipsOverlap(props.team.winners.all, props.team.winners.players.length)
  : chipsOverlap(props.team.all, props.team.players.length));
const teamColours = computed(() => props.team.players.map(p => p.colour));

/**
 * A Winner's fill and ink: their Player's deepened colour faded, or the won row's own once the Player is removed.
 * @param colour the Player's colour index, or null
 * @returns the chip's style
 */
function winnerLook(colour: number | null) {
  return colour === null
    ? { background: "var(--color-won-surface)", color: "var(--color-won-text)" }
    : {
        background: winnerFill(overlayPlayerFill(colour)),
        color: winnerInk(overlayPlayerFill(colour)),
      };
}
</script>

<template>
  <span
    v-if="team.winners"
    data-overlay-players
    data-winners
    role="group"
    :aria-label="t('common.winners')"
    class="mt-1 flex min-w-0 items-center"
    :class="overlap ? undefined : 'gap-1.5'"
  >
    <span
      v-if="team.winners.all"
      data-overlay-all
      data-winner
      role="img"
      :aria-label="t('workspace.bench.allName')"
      class="box-border inline-flex h-[34px] flex-none items-center gap-[5px] rounded-full bg-(--ov-row) pr-3 pl-1.5 font-body text-[15px] leading-none font-extrabold whitespace-nowrap text-(--ov-ink) [box-shadow:0_0_0_2px_var(--ov-border)]"
    >
      <UiAllDisc
        :colours="team.winners.colours"
        :size="22"
        :fill="overlayPlayerFill"
        winner
      /><span aria-hidden="true">{{ t("workspace.bench.all") }}</span>
    </span>
    <template v-else>
      <span
        v-for="(winner, index) in team.winners.players"
        :key="index"
        data-overlay-chip
        data-winner
        role="img"
        :aria-label="winner.name"
        class="inline-flex size-[34px] flex-none items-center justify-center rounded-full font-display text-[14px] leading-none [font-weight:var(--font-weight-display)] tracking-[.02em] whitespace-nowrap [box-shadow:0_0_0_2px_var(--color-player-ring)]"
        :class="overlap && index > 0 && '-ms-3.5'"
        :style="winnerLook(winner.colour)"
      ><span aria-hidden="true">{{ winner.initials }}</span></span>
    </template>
  </span>
  <span
    v-else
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
      <UiAllDisc
        :colours="teamColours"
        :size="22"
        :fill="overlayPlayerFill"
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
