<script lang="ts" setup>
import type { MaterialIconName } from "~/utils/material-icons";
import type { LoopSpec } from "~/utils/motion/loop-sync";

// The hero's five clay chips around Winniebert (frame 19a, the prototype's `data-par` blocks; S04 in frame 19e): a
// running timer, a Won Challenge, a Counter, Pinned and Complete. Decorative, so hidden from assistive technology.
// Each chip bobs on its own loop, and `follow()` glides it toward the pointer by its depth (`m.heroParallax`). Under
// reduced motion they stand still where they rest: no loop, no glide, and a glide that was held is let go.
// The loop runs on a wrapper and the tilt sits on the chip, so a bobbing chip keeps its tilt.

interface Chip {
  /** How far it glides toward the pointer: the prototype's `data-par`. */
  depth: number;
  /** Its own loop, with a delay so two bobbing chips are out of step. */
  loop: LoopSpec;
  /** The icon at its start. */
  icon: MaterialIconName;
  /** The icon's size in px. */
  iconSize: number;
  /** Its words. */
  text: string;
  /** Where it sits in the art column. */
  place: string;
  /** Its own look: size, colours, lip, type and tilt. */
  look: string;
}

const CHIPS: Chip[] = [
  {
    depth: 1.3,
    loop: { name: "bob" },
    icon: "timer",
    iconSize: 26,
    text: "3:12:44",
    place: "top-10 left-0",
    look: "h-[62px] [font-family:var(--font-display)] [font-weight:var(--font-weight-display)] gap-2.5 rounded-[31px] pr-[22px] pl-2.5 text-[26px] bg-(--color-running-surface) text-(--color-running-text) shadow-[0_0_0_4px_var(--color-running-ring),0_8px_0_0_var(--color-running-lip)] rotate-[-6deg]",
  },
  {
    depth: 1.8,
    loop: "stick",
    icon: "check_circle",
    iconSize: 28,
    text: "Won · Hades",
    place: "top-2.5 right-1.5",
    look: "h-[58px] [font-family:var(--font-display)] [font-weight:var(--font-weight-display)] gap-2 rounded-[29px] pr-[22px] pl-3.5 text-[24px] bg-(--color-won) text-(--color-on-accent) shadow-[0_7px_0_-1px_var(--color-won-lip),var(--shadow-sticker)]",
  },
  {
    depth: 0.9,
    loop: { name: "bob", delay: -900 },
    icon: "star",
    iconSize: 24,
    text: "87 / 120",
    place: "top-[300px] -left-[30px]",
    look: "h-[54px] [font-family:var(--font-display)] [font-weight:var(--font-weight-display)] gap-1.5 rounded-[27px] px-5 text-[22px] bg-surface text-text shadow-[0_7px_0_-2px_var(--color-lip),0_14px_22px_-12px_var(--color-drop)] rotate-[5deg]",
  },
  {
    depth: 1.5,
    loop: "wobble",
    icon: "push_pin",
    iconSize: 22,
    text: "Pinned",
    place: "top-[330px] -right-2.5",
    look: "h-12 gap-1.5 rounded-3xl pr-[18px] pl-3 text-[18px] bg-(--color-pinned) text-(--color-on-accent) shadow-[0_6px_0_-1px_var(--color-pinned-lip)] [font-family:var(--font-body)] font-extrabold",
  },
  {
    depth: 2.2,
    loop: { name: "bob", delay: -1700 },
    icon: "emoji_events",
    iconSize: 32,
    text: "Complete!",
    place: "bottom-1.5 left-[150px]",
    look: "h-[66px] [font-family:var(--font-display)] [font-weight:var(--font-weight-display)] gap-2.5 rounded-[33px] pr-[26px] pl-3.5 text-[26px] bg-(--color-complete) text-(--color-on-accent) shadow-[0_8px_0_-1px_var(--color-complete-lip),0_16px_24px_-12px_var(--color-drop)] rotate-[-3deg]",
  },
];

const m = useWinniesMotion();
const vLoop = useLoopDirective();
const glides = useTemplateRef<HTMLElement[]>("glides");

/**
 * Glides every chip toward the pointer by its depth.
 *
 * @param x the pointer across the hero, -0.5 at its left edge to 0.5 at its right
 * @param y the pointer down the hero, -0.5 at its top to 0.5 at its bottom
 */
function follow(x: number, y: number) {
  glides.value?.forEach((el, i) => m.heroParallax(el, x, y, CHIPS[i]!.depth));
}

// Reduced motion lets a held glide go: the recipe puts a chip back at rest when the Ambient tier is off.
let unsubscribe: (() => void) | null = null;
onMounted(() => {
  unsubscribe = m.subscribe(({ reduced }) => {
    if (reduced)
      follow(0, 0);
  });
});
onBeforeUnmount(() => unsubscribe?.());

defineExpose({ follow });
</script>

<template>
  <div
    v-for="chip in CHIPS"
    ref="glides"
    :key="chip.text"
    aria-hidden="true"
    data-hero-chip
    class="absolute"
    :class="chip.place"
  >
    <div v-loop="chip.loop">
      <div
        class="flex items-center leading-none whitespace-nowrap"
        :class="chip.look"
      >
        <span
          v-if="chip.icon === 'timer'"
          class="flex size-11 items-center justify-center rounded-full bg-accent text-on-accent shadow-[0_4px_0_-1px_var(--color-accent-lip)]"
        >
          <UiIcon
            :name="chip.icon"
            fill
            :style="{ fontSize: `${chip.iconSize}px` }"
          />
        </span>
        <UiIcon
          v-else
          :name="chip.icon"
          fill
          :class="chip.icon === 'star' && 'text-(--color-text-accent)'"
          :style="{ fontSize: `${chip.iconSize}px` }"
        />
        {{ chip.text }}
      </div>
    </div>
  </div>
</template>
