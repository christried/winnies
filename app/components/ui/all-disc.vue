<!-- app/components/ui/all-disc.vue -->
<script setup lang="ts">
import { allDiscFill } from "~/utils/all-disc";

// All's disc (#798, spec #791 story 29): the whole team as one filled disc, as a Player's chip is one: equal slices, one
// per Player in their colour, in the team's order, clockwise from the top (`allDiscFill`); one Player fills it whole.
// The Player ring gives it its edge in dark. In the All pill it is the dot before the word; on a Bench seat it is the
// chip itself, with a lip in the control's lip colour, as a Player chip has one in its fill's darker shade (`lip`).
// Greyed, it is drained of its colours, for a Challenge's Winners (#799). Only the picture: whatever holds it names All,
// so it is hidden from assistive technology.
const props = withDefaults(defineProps<{
  /** The team's colour indexes, 0 to 11, in the order the Players were added. */
  colours: readonly number[];
  /** The diameter in px. */
  size: number;
  /** A chip of its own, on a Bench seat: the lip and the highlight of a Player chip. */
  lip?: boolean;
  /** Drained of its colours: All among a Won Challenge's Winners. */
  greyed?: boolean;
  /** The CSS value of a colour on the surface: the Player tokens, or the Overlay's deepened fills. */
  fill?: (colour: number) => string;
}>(), {
  lip: false,
  greyed: false,
  fill: undefined,
});

const background = computed(() => allDiscFill(props.colours, props.fill));
</script>

<template>
  <span
    aria-hidden="true"
    data-all-disc
    :data-greyed="props.greyed || undefined"
    class="relative box-border inline-block flex-none rounded-full"
    :class="[
      props.lip
        ? 'shadow-[0_0_0_2px_var(--color-player-ring),0_4px_0_0_var(--color-control-lip),inset_0_2px_3px_rgba(255,255,255,.25)]'
        : 'shadow-[0_0_0_2px_var(--color-player-ring)]',
      props.greyed && 'opacity-60 grayscale',
    ]"
    :style="{ width: `${props.size}px`, height: `${props.size}px`, background }"
  />
</template>
