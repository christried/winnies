<script lang="ts" setup>
import type { LoopSpec } from "~/utils/motion/loop-sync";
import type { Translate } from "~/utils/translate";

// The hero's five clay chips around Winniebert (frame 19a, the prototype's `data-par` blocks; S04 in frame 19e), each
// something the page shows again below (#529, spec #518): the running timer and the Counter as the frame has them, a
// "Live" chip with the glowing dot of the Example run's stream frame, a progress chip with a small bar, and a Face
// beside its Challenge Timer. The frame's "Won · Hades", "Pinned" and "Complete!" are gone (`docs/design-deviations.md`).
// Decorative, so hidden from assistive technology.
// Each chip bobs on its own loop, and `follow()` glides it toward the pointer by its depth (`m.heroParallax`). Under
// reduced motion they stand still where they rest: no loop, no glide, and a glide that was held is let go.
// The loop runs on a wrapper and the tilt sits on the chip, so a bobbing chip keeps its tilt.

interface Chip {
  /** What it shows. */
  kind: "timer" | "counter" | "live" | "progress" | "face";
  /** How far it glides toward the pointer: the prototype's `data-par`. */
  depth: number;
  /** Its own loop, with a delay so two bobbing chips are out of step. */
  loop: LoopSpec;
  /** Its words, in the reader's language: the numbers are the same in both. */
  text: (t: Translate) => string;
  /** Where it sits in the art column. */
  place: string;
  /** Its own look: size, colours, lip, type and tilt. */
  look: string;
}

/** The display face of the chips' words. */
const DISPLAY = "[font-family:var(--font-display)] [font-weight:var(--font-weight-display)]";
/** The clay of a chip on the plain surface: the Counter, the progress and the Face. */
const SURFACE = "bg-surface text-text shadow-[0_7px_0_-2px_var(--color-lip),0_14px_22px_-12px_var(--color-drop)]";

// Two on the left and two on the right of Winniebert, the deeper ones higher, and the deepest under his feet. The
// Live chip, top right, opposite the timer; the progress chip, middle right, opposite the Counter.
const CHIPS: Chip[] = [
  {
    kind: "timer",
    depth: 1.3,
    loop: { name: "bob" },
    text: () => "3:12:44",
    place: "top-10 left-0",
    look: `h-[62px] ${DISPLAY} gap-2.5 rounded-[31px] pr-[22px] pl-2.5 text-[26px] bg-(--color-running-surface) text-(--color-running-text) shadow-[0_0_0_4px_var(--color-running-ring),0_8px_0_0_var(--color-running-lip)] rotate-[-6deg]`,
  },
  {
    kind: "counter",
    depth: 0.9,
    loop: { name: "bob", delay: -900 },
    text: () => "87 / 120",
    place: "top-[300px] -left-[30px]",
    look: `h-[54px] ${DISPLAY} gap-1.5 rounded-[27px] px-5 text-[22px] ${SURFACE} rotate-[5deg]`,
  },
  {
    kind: "live",
    depth: 1.8,
    loop: "stick",
    text: t => t("landing.hero.live"),
    place: "top-5 right-6",
    look: "h-[52px] gap-2.5 rounded-[26px] pr-[22px] pl-[18px] text-[22px] font-extrabold bg-accent text-on-accent shadow-[0_0_0_4px_var(--color-keyline),0_9px_0_0_var(--color-accent-lip)] rotate-[4deg]",
  },
  {
    kind: "progress",
    depth: 1.5,
    loop: "wobble",
    text: t => t("landing.hero.won", { won: 5, total: 8 }),
    place: "top-[320px] -right-2.5",
    look: `h-[54px] ${DISPLAY} gap-3 rounded-[27px] pr-4 pl-5 text-[20px] ${SURFACE} rotate-[-4deg]`,
  },
  {
    kind: "face",
    depth: 2.2,
    loop: { name: "bob", delay: -1700 },
    text: () => "1:04:19",
    place: "bottom-1.5 left-[160px]",
    look: `h-[62px] ${DISPLAY} gap-3 rounded-[31px] pr-6 pl-2.5 text-[26px] ${SURFACE} rotate-[-3deg]`,
  },
];

const { t } = useI18n();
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
    :key="chip.kind"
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
          v-if="chip.kind === 'timer'"
          class="flex size-11 items-center justify-center rounded-full bg-accent text-on-accent shadow-[0_4px_0_-1px_var(--color-accent-lip)]"
        >
          <UiIcon
            name="timer"
            fill
            :style="{ fontSize: '26px' }"
          />
        </span>
        <UiIcon
          v-else-if="chip.kind === 'counter'"
          name="star"
          fill
          class="text-(--color-text-accent)"
          :style="{ fontSize: '24px' }"
        />
        <span
          v-else-if="chip.kind === 'live'"
          v-loop="'glow'"
          class="size-3.5 rounded-round bg-on-accent"
        />
        <UiFace
          v-else-if="chip.kind === 'face'"
          mood="locked-in"
          :size="44"
        />
        {{ chip.text(t) }}
        <!-- Five of eight Won: the track and its striped fill, as the Winnie card's progress bar draws them. -->
        <span
          v-if="chip.kind === 'progress'"
          class="box-border h-4 w-[88px] rounded-full bg-surface-sunken p-[3px] shadow-well"
        >
          <span class="block h-full w-5/8 rounded-full [background:var(--texture-stripes-won)]" />
        </span>
      </div>
    </div>
  </div>
</template>
