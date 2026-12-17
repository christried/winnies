<!-- app/components/ui/player-chip.vue -->
<script setup lang="ts">
import { playerColourVar } from "#shared/utils/player-colour";
import { winnerFill, winnerInk } from "~/utils/winner-colour";

// A Player's chip (spec #481, 03-components.md `player-chip`, frame 30a): the initials in the display face on the
// Player's colour, the one white ink, a 2px ring that gives it its edge in dark and a clay lip in the fill's own darker
// shade. Only the picture: the seat, the menu trigger or the row it sits in names the Player, so it is hidden from
// assistive technology. Sizes: 30px on a desktop row and in the legend, 36px in a desktop Bench seat and the name field,
// 44px on the phone's Bench.
//
// As a Winner, it is one of a Won Challenge's Winners (spec #791, #799, #855): the Player's colour faded toward the won
// row's surface, the initials in the colour deepened (white in dark, `winnerFill`, `winnerInk`), and the Player ring
// without the lip, as nothing presses it. A removed Player's colour is gone with them: their chip is the won row's own
// surface under its won ink, inside the ring.
const props = withDefaults(defineProps<{
  /** What the chip shows: one or two graphemes (`initials`). */
  initials: string;
  /** The Player's colour index, 0 to 11; null for a Winner whose Player is removed. */
  colour?: number | null;
  /** The diameter in px. */
  size?: 30 | 36 | 44;
  /** One of a Won Challenge's Winners: faded, without the lip. */
  winner?: boolean;
}>(), {
  colour: 0,
  size: 30,
  winner: false,
});

const SIZES = {
  30: "size-[30px] text-[12px]",
  36: "size-9 text-[14px]",
  44: "size-11 text-[16px]",
} as const;

// A Winner's fill and ink: faded in the Player's colour, or the won row's own without a Player.
const winnerLook = computed(() => props.colour === null
  ? { background: "var(--color-won-surface)", color: "var(--color-won-text)" }
  : {
      background: winnerFill(playerColourVar(props.colour)),
      color: winnerInk(playerColourVar(props.colour)),
    });
</script>

<template>
  <span
    v-if="props.winner"
    aria-hidden="true"
    data-player-chip
    data-winner
    class="relative inline-flex flex-none items-center justify-center rounded-full [font-family:var(--font-display)] leading-none [font-weight:var(--font-weight-display)] tracking-[.02em] whitespace-nowrap shadow-[0_0_0_2px_var(--color-player-ring)]"
    :class="SIZES[props.size]"
    :style="winnerLook"
  >{{ initials }}</span>
  <span
    v-else
    aria-hidden="true"
    data-player-chip
    class="relative inline-flex flex-none items-center justify-center rounded-full bg-(--pc) [font-family:var(--font-display)] leading-none [font-weight:var(--font-weight-display)] tracking-[.02em] whitespace-nowrap text-(--player-ink) shadow-[0_0_0_2px_var(--color-player-ring),0_4px_0_0_var(--pc-lip),inset_0_2px_3px_rgba(255,255,255,.25)]"
    :class="SIZES[props.size]"
    :style="{ '--pc': playerColourVar(props.colour ?? 0), '--pc-lip': `color-mix(in srgb, ${playerColourVar(props.colour ?? 0)} 60%, #000)` }"
  >{{ initials }}</span>
</template>
