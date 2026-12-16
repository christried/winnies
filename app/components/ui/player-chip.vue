<!-- app/components/ui/player-chip.vue -->
<script setup lang="ts">
import { playerColourVar } from "#shared/utils/player-colour";

// A Player's chip (spec #481, 03-components.md `player-chip`, frame 30a): the initials in the display face on the
// Player's colour, the one white ink, a 2px ring that gives it its edge in dark and a clay lip in the fill's own darker
// shade. Only the picture: the seat, the menu trigger or the row it sits in names the Player, so it is hidden from
// assistive technology. Sizes: 30px on a desktop row and in the legend, 36px in a desktop Bench seat and the name field,
// 44px on the phone's Bench.
//
// Greyed, it is one of a Won Challenge's Winners (spec #791, #799): no Player's colour, as the record of winners keeps
// none and a removed Player has none left, but the sunken well's fill with the muted ink, drained of their tint, and the
// Player ring without the lip, as nothing presses it. The muted ink keeps its contrast on the well, unlike a faded chip.
const props = withDefaults(defineProps<{
  /** What the chip shows: one or two graphemes (`initials`). */
  initials: string;
  /** The Player's colour index, 0 to 11; a greyed chip has none. */
  colour?: number;
  /** The diameter in px. */
  size?: 30 | 36 | 44;
  /** One of a Won Challenge's Winners: greyed, without the Player's colour. */
  greyed?: boolean;
}>(), {
  colour: 0,
  size: 30,
  greyed: false,
});

const SIZES = {
  30: "size-[30px] text-[12px]",
  36: "size-9 text-[14px]",
  44: "size-11 text-[16px]",
} as const;
</script>

<template>
  <span
    v-if="props.greyed"
    aria-hidden="true"
    data-player-chip
    data-greyed
    class="relative inline-flex flex-none items-center justify-center rounded-full bg-surface-sunken [font-family:var(--font-display)] leading-none [font-weight:var(--font-weight-display)] tracking-[.02em] whitespace-nowrap text-text-muted shadow-[0_0_0_2px_var(--color-player-ring)] grayscale"
    :class="SIZES[props.size]"
  >{{ initials }}</span>
  <span
    v-else
    aria-hidden="true"
    data-player-chip
    class="relative inline-flex flex-none items-center justify-center rounded-full bg-(--pc) [font-family:var(--font-display)] leading-none [font-weight:var(--font-weight-display)] tracking-[.02em] whitespace-nowrap text-(--player-ink) shadow-[0_0_0_2px_var(--color-player-ring),0_4px_0_0_var(--pc-lip),inset_0_2px_3px_rgba(255,255,255,.25)]"
    :class="SIZES[props.size]"
    :style="{ '--pc': playerColourVar(props.colour), '--pc-lip': `color-mix(in srgb, ${playerColourVar(props.colour)} 60%, #000)` }"
  >{{ initials }}</span>
</template>
