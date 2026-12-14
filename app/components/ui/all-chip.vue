<!-- app/components/ui/all-chip.vue -->
<script setup lang="ts">
// The All chip (spec #481, #684, 03-components.md `all-chip`, frame 30a): the whole team at once. A pill on the raised
// surface with All's disc (#798: equal slices in the Players' colours, in the team's order, `UiAllDisc`) and the word
// "All" / „Alle“, with a player chip's ring and a lip in the control's lip colour. On a Bench seat it is All's disc
// alone, a filled chip the size of a Player's, the seat's text saying the word (`word` off). Only the picture: the seat
// or the button it sits in names it ("All Players"), so it is hidden from assistive technology. Sizes: 30px on a desktop
// row; 36px on a phone row and in a desktop Bench seat; 44px on the phone's Bench.
//
// Greyed, it is All among a Won Challenge's Winners (spec #791, #799): the greyed disc in a pill as a greyed Player chip
// is drawn: the sunken well's fill and the muted word, drained of their tint, with the Player ring and no lip, as
// nothing presses it.
const props = withDefaults(defineProps<{
  /** The team's colour indexes, in the order the Players were added: the disc's slices. */
  colours: readonly number[];
  /** The height in px; the seat's disc's diameter too. */
  size?: 30 | 36 | 44;
  /** The word beside the disc: a row's chip. Off, the disc alone: a Bench seat's. */
  word?: boolean;
  /** All among a Won Challenge's Winners: greyed, its disc drained of the colours. */
  greyed?: boolean;
}>(), {
  size: 30,
  word: true,
  greyed: false,
});

// The pill: height, padding beside the disc and the word's size (`.pchip--all`, `.pchip--all.pchip--36`).
const PILLS = {
  30: "h-[30px] gap-[5px] pr-[11px] pl-1.5 text-[13px]",
  36: "h-9 gap-[5px] pr-3.5 pl-2 text-[15px]",
  44: "h-11 gap-[5px] pr-3.5 pl-2 text-[15px]",
} as const;
</script>

<template>
  <UiAllDisc
    v-if="!props.word"
    data-all-chip
    :colours="props.colours"
    :size="props.size"
    :lip="!props.greyed"
    :greyed="props.greyed"
  />
  <span
    v-else
    aria-hidden="true"
    data-all-chip
    :data-greyed="props.greyed || undefined"
    class="relative box-border inline-flex flex-none items-center rounded-full font-body leading-none font-extrabold whitespace-nowrap"
    :class="[
      PILLS[props.size],
      props.greyed
        ? 'bg-surface-sunken text-text-muted shadow-[0_0_0_2px_var(--color-player-ring)] grayscale'
        : 'bg-surface-raised text-text shadow-[0_0_0_2px_var(--color-player-ring),0_4px_0_0_var(--color-control-lip),inset_0_2px_3px_rgba(255,255,255,.25)]',
    ]"
  >
    <UiAllDisc
      :colours="props.colours"
      :size="props.size === 30 ? 18 : 22"
      :greyed="props.greyed"
    />
    {{ $t("workspace.bench.all") }}
  </span>
</template>
