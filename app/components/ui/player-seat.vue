<!-- app/components/ui/player-seat.vue -->
<script setup lang="ts">
// A Player's seat on the Bench (spec #481, 03-components.md `bench-seat`, frame 30b): the whole seat is one button, the
// trigger of the Player's menu, named by the full name it shows (the chip is only its picture). Desktop: a 44px sunken pill, the 36px chip and the name beside
// it. Phone: a 56px column of the 44px chip and the name under it, cut with an ellipsis, and then whole on hover, focus
// and a long press (`UiCutText`, #823). The caller's attributes (the
// menu's `trigger`) fall through to the button. A state's selector matches the real pseudo-class or the component test's hook class
// (`is-hover`, `is-focus`).
//
// The seat drags its Player (#683): `touch-action: none`, so a finger that starts on it drags. While the chip is carried
// the seat stays as its dashed ghost: a dashed ring for the chip and the name muted (`ghost`, frame 30e).
//
// The All seat (#684, frame 30b): All's disc as its chip, equal slices in the team's colours (#798), and the word "All"
// beside it, named "All Players" (`label`), which holds the word it shows.
withDefaults(defineProps<{
  /** The Player's full name: the seat's text and, without `label`, its accessible name. */
  name: string;
  /** Their initials, on the chip; none for All. */
  initials?: string;
  /** Their colour index, 0 to 11; none for All. */
  colour?: number;
  /** The All seat: All's disc in the Player chip's place. */
  all?: boolean;
  /** The team's colour indexes, in the order the Players were added: All's disc's slices. */
  allColours?: readonly number[];
  /** The accessible name where it says more than the text: "All Players". */
  label?: string;
  /** The chip is carried away: the seat is its dashed ghost. */
  ghost?: boolean;
}>(), {
  initials: "",
  colour: 0,
  all: false,
  allColours: () => [],
  label: undefined,
  ghost: false,
});

const phone = usePhone();
</script>

<template>
  <button
    type="button"
    data-player-seat
    :aria-label="label"
    class="relative box-border inline-flex h-11 max-w-60 flex-none cursor-pointer touch-none appearance-none items-center gap-[9px] rounded-pill border-0 bg-surface-sunken py-0 pr-4 pl-1 font-body text-[15px] leading-none font-extrabold whitespace-nowrap text-text outline-none max-sm:h-auto max-sm:w-14 max-sm:max-w-none max-sm:flex-col max-sm:justify-start max-sm:gap-[5px] max-sm:rounded-[22px] max-sm:bg-transparent max-sm:px-0 max-sm:pt-0 max-sm:pb-0.5 max-sm:text-[11.5px] max-sm:leading-[1.2] max-sm:font-bold [&:is(:focus-visible,.is-focus)]:shadow-[0_0_0_3px_var(--color-focus)] [&:is(:hover,.is-hover):not(:focus-visible,.is-focus)]:bg-control-hover [&:is(:hover,.is-hover):not(:focus-visible,.is-focus)]:shadow-[0_0_0_2px_var(--color-border)] max-sm:[&:is(:hover,.is-hover):not(:focus-visible,.is-focus)]:bg-transparent max-sm:[&:is(:hover,.is-hover):not(:focus-visible,.is-focus)]:shadow-none"
  >
    <span
      v-if="ghost"
      data-player-ghost
      aria-hidden="true"
      class="box-border size-9 flex-none rounded-full border-2 border-dashed border-text-muted max-sm:size-11"
    />
    <UiAllChip
      v-else-if="all"
      :colours="allColours"
      :word="false"
      :size="phone ? 44 : 36"
    />
    <UiPlayerChip
      v-else
      :initials="initials"
      :colour="colour"
      :size="phone ? 44 : 36"
    />
    <UiCutText
      :text="name"
      data-player-name
      class="max-sm:w-full max-sm:text-center"
      :class="ghost && 'text-text-muted'"
    />
  </button>
</template>
