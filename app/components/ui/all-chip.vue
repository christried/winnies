<!-- app/components/ui/all-chip.vue -->
<script setup lang="ts">
// The All chip (spec #481, #684, 03-components.md `all-chip`, frame 30a): the whole team at once, never a person's
// colour. A pill on the raised surface with a dot of all twelve Player colours and the word "All" / „Alle“, with a
// player chip's ring and a lip in the control's lip colour. On a Bench seat it is round and shows the dot alone, the
// seat's text saying the word (`word` off). Only the picture: the seat or the button it sits in names it ("All
// Players"), so it is hidden from assistive technology. Sizes: 30px on a desktop row; 36px on a phone row and in a
// desktop Bench seat; 44px on the phone's Bench.
const props = withDefaults(defineProps<{
  /** The height in px; the round seat chip's diameter too. */
  size?: 30 | 36 | 44;
  /** The word beside the dot: a row's chip. Off, a round chip with the dot alone: a Bench seat's. */
  word?: boolean;
}>(), {
  size: 30,
  word: true,
});

// The pill: height, padding beside the dot and the word's size (`.pchip--all`, `.pchip--all.pchip--36`).
const PILLS = {
  30: "h-[30px] gap-[5px] pr-[11px] pl-1.5 text-[13px]",
  36: "h-9 gap-[5px] pr-3.5 pl-2 text-[15px]",
  44: "h-11 gap-[5px] pr-3.5 pl-2 text-[15px]",
} as const;
// The round chip of a seat, the dot alone.
const ROUNDS = {
  30: "size-[30px] justify-center",
  36: "size-9 justify-center",
  44: "size-11 justify-center",
} as const;
</script>

<template>
  <span
    aria-hidden="true"
    data-all-chip
    class="relative box-border inline-flex flex-none items-center rounded-full bg-surface-raised font-body leading-none font-extrabold whitespace-nowrap text-text shadow-[0_0_0_2px_var(--color-player-ring),0_4px_0_0_var(--color-control-lip),inset_0_2px_3px_rgba(255,255,255,.25)]"
    :class="props.word ? PILLS[props.size] : ROUNDS[props.size]"
  >
    <span
      class="flex-none rounded-full bg-[conic-gradient(var(--player-1)_0_30deg,var(--player-2)_0_60deg,var(--player-3)_0_90deg,var(--player-4)_0_120deg,var(--player-5)_0_150deg,var(--player-6)_0_180deg,var(--player-7)_0_210deg,var(--player-8)_0_240deg,var(--player-9)_0_270deg,var(--player-10)_0_300deg,var(--player-11)_0_330deg,var(--player-12)_0_360deg)] shadow-[0_0_0_2px_var(--color-player-ring)]"
      :class="props.size === 30 ? 'size-[18px]' : 'size-[22px]'"
    />
    <template v-if="props.word">{{ $t("workspace.bench.all") }}</template>
  </span>
</template>
