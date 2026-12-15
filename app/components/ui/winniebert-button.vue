<script setup lang="ts">
import type { WinniebertFace } from "~/utils/winniebert";
import { defaultTokens } from "~/utils/motion/tokens";
import { realTimerClock } from "~/utils/timer-clock";
import { triggerAttrs } from "~/utils/tooltip";
import { boop as boopRule, cheerClockKey } from "~/utils/winniebert";

// Boop Winniebert (#468, spec #456, S02): Winniebert's interactive form, a button on the Landing, the Changelog and the
// Workspace's Winnie card (#536).
//
// A press plays the engine's `boop` (the hop and confetti from the surface's particle layer) and shows the Cheer face
// for `--dur-cheer`, then the resting Mood again. A boop during a boop starts it again. Under reduced motion the engine
// plays nothing and the token is 0ms, so the face holds Cheer for the handoff's own `--dur-cheer` instead: the face
// change is the answer there (S02's reduced column).
//
// While its owner says a moment is playing (`moment`: a Won's Cheer, the Complete celebration) a press does nothing, so a
// Boop never cuts one short (`boop` in utils/winniebert.ts), and a moment that starts ends a Boop under way. The owner
// plays its moments on the Winniebert inside, through the same `cheer()`, `celebrate()` and `sigh()` as `UiWinniebert`'s.
//
// Its name shows in the app's own tooltip (#510), not the browser's `title`. The bubble repeats the name, so it describes
// nothing. The name is the button's own hidden text, not an `aria-label`: in Snooze his face draws "z Z" as SVG text,
// which axe would count as visible text missing from a label (#536). The tooltip wraps the button in a fragment, so the
// caller's attributes are bound onto the button by hand.
defineOptions({ inheritAttrs: false });

const props = withDefaults(defineProps<{
  /** The Mood Winniebert rests in between boops */
  mood: WinniebertFace;
  /** The body's width in px: 320 on the Landing, 230 on the Changelog, which bursts the prototype's smaller 14 */
  size?: number;
  /** A moment is playing (a Won's Cheer, the Complete celebration): a press does nothing */
  moment?: boolean;
}>(), { size: 320, moment: false });

const attrs = useAttrs();

const { t } = useI18n();
/** The name, and what the bubble says. */
const name = computed(() => t("common.boopWinniebert"));

const m = useWinniesMotion();
// The timer the Cheer face is held with: the browser's, unless a component test provides one it moves by hand.
const clock = inject(cheerClockKey, realTimerClock);
const winniebert = useTemplateRef<{
  /** The wrapper that hops. */
  el: HTMLElement | null;
  /** The Cheer for a Won. */
  cheer: () => Promise<void>;
  /** The Complete moment's double jump and burst. */
  celebrate: () => void;
  /** The give-up moment's part of Winniebert. */
  sigh: (delay: number) => Promise<void>;
}>("winniebert");

/** Below this size Winniebert bursts the Changelog's smaller boop. */
const LANDING_SIZE = 320;
/** The handoff's `--dur-cheer`, for the reduced boop, where the token reads 0ms. */
const REDUCED_CHEER_MS = defaultTokens().D.cheer;

const cheering = ref(false);
const face = computed<WinniebertFace>(() => cheering.value
  ? "cheer"
  : props.mood);

let timer: unknown;
onBeforeUnmount(() => clock.clearTimeout(timer));

// A moment that starts takes the face over from a Boop under way.
watch(() => props.moment, (moment) => {
  if (moment) {
    clock.clearTimeout(timer);
    cheering.value = false;
  }
});

/** Plays the boop and holds the Cheer face, from the start again when a boop is already under way. */
function boop() {
  if (!boopRule(props.mood, { moment: props.moment }).plays)
    return;
  const full = m.on("cel");
  m.boop(winniebert.value?.el ?? null, props.size < LANDING_SIZE
    ? "small"
    : "large");
  cheering.value = true;
  clock.clearTimeout(timer);
  timer = clock.setTimeout(() => {
    cheering.value = false;
  }, full
    ? m.T().D.cheer
    : REDUCED_CHEER_MS);
}

defineExpose({
  /** The wrapper that hops, as `UiWinniebert`'s `el`. */
  el: computed(() => winniebert.value?.el ?? null),
  /**
   * Cheers for a Won, as `UiWinniebert` does.
   * @returns when the Cheer is over
   */
  cheer: () => winniebert.value?.cheer(),
  /**
   * The Complete moment's part of Winniebert, as `UiWinniebert` plays it.
   * @returns nothing
   */
  celebrate: () => winniebert.value?.celebrate(),
  /**
   * The give-up moment's part of Winniebert, as `UiWinniebert` plays it.
   * @param delay when his breath starts, in ms from now
   * @returns when he has settled
   */
  sigh: (delay: number) => winniebert.value?.sigh(delay),
});
</script>

<template>
  <UiTooltip
    v-slot="{ trigger }"
    :text="name"
    :describes="false"
  >
    <button
      v-bind="triggerAttrs(trigger, attrs)"
      type="button"
      class="relative cursor-pointer appearance-none rounded-[50%] border-0 bg-transparent p-0 focus-halo-outline"
      @click="boop()"
    >
      <span class="sr-only">{{ name }}</span>
      <UiWinniebert
        ref="winniebert"
        :mood="face"
        :size="size"
      />
    </button>
  </UiTooltip>
</template>
