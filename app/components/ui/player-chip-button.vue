<!-- app/components/ui/player-chip-button.vue -->
<script setup lang="ts">
import { triggerAttrs } from "~/utils/tooltip";

// A Player's chip on a Challenge row (spec #481, #683, frames 30a and 30c): a button, the trigger of the Player's menu,
// named by the full name (visually hidden; the chip is only its picture), which a resting mouse shows as a tooltip on a
// desktop. 30px on a desktop row; 36px on a phone with 4px around it, a 44px target. A press that moves drags the
// Player (`touch-action: none`, so a finger that starts on a chip drags it rather than scrolling the page); one that does
// not opens the menu. Hover lifts it by 2px, a press sinks it, the focus ring sits outside the chip's own ring. A state's
// selector matches the real pseudo-class or the component test's hook class (`is-hover`, `is-focus`). The caller's attributes
// (the menu's `trigger`) fall through to the button. While the chip is carried the button stays as its dashed ghost
// (`ghost`, frame 30a "left behind").
//
// All (#684, frames 30a and 30c): the All chip, All's disc (#798) and the word, named "All Players" as its tooltip says;
// its ghost is a dashed pill of its size.
defineOptions({ inheritAttrs: false });

withDefaults(defineProps<{
  /** The Player's full name, or "All Players": the button's accessible name and the tooltip. */
  name: string;
  /** Their initials, on the chip; none for All. */
  initials?: string;
  /** Their colour index, 0 to 11; none for All. */
  colour?: number;
  /** The All chip in the Player chip's place. */
  all?: boolean;
  /** The team's colour indexes, in the order the Players were added: All's disc's slices. */
  allColours?: readonly number[];
  /** The chip is carried away: a dashed ring stays in its place. */
  ghost?: boolean;
}>(), {
  initials: "",
  colour: 0,
  all: false,
  allColours: () => [],
  ghost: false,
});

const attrs = useAttrs();
const phone = usePhone();
</script>

<template>
  <UiTooltip
    v-slot="{ trigger }"
    :text="name"
    :describes="false"
    :enabled="!phone"
  >
    <button
      type="button"
      data-player-chip-button
      v-bind="triggerAttrs(trigger, attrs)"
      class="relative inline-flex flex-none cursor-pointer touch-none appearance-none items-center justify-center rounded-full border-0 bg-transparent p-0 outline-none select-none max-sm:p-1 [&:active]:translate-y-0.5 [&:is(:focus-visible,.is-focus)]:outline-[length:var(--focus-width)] [&:is(:focus-visible,.is-focus)]:outline-offset-2 [&:is(:focus-visible,.is-focus)]:outline-focus [&:is(:focus-visible,.is-focus)]:outline-solid max-sm:[&:is(:focus-visible,.is-focus)]:-outline-offset-1 [@media(hover:hover)]:[&:is(:hover,.is-hover)]:-translate-y-0.5"
    >
      <span
        v-if="ghost && all"
        data-player-ghost
        aria-hidden="true"
        class="relative flex flex-none"
      >
        <UiAllChip
          class="invisible"
          :colours="allColours"
          :size="phone ? 36 : 30"
        />
        <span class="absolute inset-0 box-border rounded-full border-2 border-dashed border-text-muted" />
      </span>
      <span
        v-else-if="ghost"
        data-player-ghost
        aria-hidden="true"
        class="box-border size-[30px] flex-none rounded-full border-2 border-dashed border-text-muted max-sm:size-9"
      />
      <UiAllChip
        v-else-if="all"
        :colours="allColours"
        :size="phone ? 36 : 30"
      />
      <UiPlayerChip
        v-else
        :initials="initials"
        :colour="colour"
        :size="phone ? 36 : 30"
      />
      <span class="sr-only">{{ name }}</span>
    </button>
  </UiTooltip>
</template>
