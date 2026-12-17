<!-- app/components/ui/all-disc.vue -->
<script setup lang="ts">
import { playerColourVar } from "#shared/utils/player-colour";
import { ALL_CHIP_SHADOW, allDiscFill } from "~/utils/all-disc";
import { winnerFill } from "~/utils/winner-colour";

// All's disc (#798, spec #791 story 29): the whole team as one filled disc, as a Player's chip is one: equal slices, one
// per Player in their colour, in the team's order, clockwise from the top (`allDiscFill`); one Player fills it whole.
// The Player ring gives it its edge in dark. In the All pill it is the dot before the word; on a Bench seat it is the
// chip itself, with a lip in the control's lip colour, as a Player chip has one in its fill's darker shade (`lip`).
// As a Winner, All among a Won Challenge's Winners (#799, #855), its slices are faded as a Winner's chip is (`winnerFill`);
// with none of them left on the team, it is the won row's own surface. Only the picture: whatever holds it names All,
// so it is hidden from assistive technology.
const props = withDefaults(defineProps<{
  /** The team's colour indexes, 0 to 11, in the order the Players were added. */
  colours: readonly number[];
  /** The diameter in px. */
  size: number;
  /** A chip of its own, on a Bench seat: the lip and the highlight of a Player chip. */
  lip?: boolean;
  /** Its colours faded: All among a Won Challenge's Winners. */
  winner?: boolean;
  /** The CSS value of a colour on the surface: the Player tokens, or the Overlay's deepened fills. */
  fill?: (colour: number) => string;
}>(), {
  lip: false,
  winner: false,
  fill: undefined,
});

const background = computed(() => {
  if (!props.winner)
    return allDiscFill(props.colours, props.fill);
  if (props.colours.length === 0)
    return "var(--color-won-surface)";
  const fill = props.fill ?? playerColourVar;
  return allDiscFill(props.colours, colour => winnerFill(fill(colour)));
});
</script>

<template>
  <span
    aria-hidden="true"
    data-all-disc
    :data-winner="props.winner || undefined"
    class="relative box-border inline-block flex-none rounded-full"
    :class="[
      props.lip
        ? ALL_CHIP_SHADOW
        : 'shadow-[0_0_0_2px_var(--color-player-ring)]',
    ]"
    :style="{ width: `${props.size}px`, height: `${props.size}px`, background }"
  />
</template>
