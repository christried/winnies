<script setup lang="ts">
import type { WinniebertFace } from "~/utils/winniebert";
import { defaultTokens } from "~/utils/motion/tokens";
import { realTimerClock } from "~/utils/timer-clock";
import { triggerAttrs } from "~/utils/tooltip";
import { cheerClockKey } from "~/utils/winniebert";

// Boop Winniebert (#468, spec #456, S02): Winniebert's interactive form, a button on the Landing and the Changelog. The
// Workspace's Winniebert stays `UiWinniebert` alone and is no button.
//
// A press plays the engine's `boop` (the hop and confetti from the surface's particle layer) and shows the Cheer face
// for `--dur-cheer`, then the resting Mood again. A boop during a boop starts it again. Under reduced motion the engine
// plays nothing and the token is 0ms, so the face holds Cheer for the handoff's own `--dur-cheer` instead: the face
// change is the answer there (S02's reduced column).
//
// Its name shows in the app's own tooltip (#510), not the browser's `title`. The bubble repeats the name, so it describes
// nothing. The tooltip wraps the button in a fragment, so the caller's attributes are bound onto the button by hand.
defineOptions({ inheritAttrs: false });

const props = withDefaults(defineProps<{
  /** The Mood Winniebert rests in between boops */
  mood: WinniebertFace;
  /** The body's width in px: 320 on the Landing, 230 on the Changelog, which bursts the prototype's smaller 14 */
  size?: number;
}>(), { size: 320 });

const attrs = useAttrs();

/** The name, and what the bubble says. */
const NAME = "Boop Winniebert";

const m = useWinniesMotion();
// The timer the Cheer face is held with: the browser's, unless a story provides one it moves by hand.
const clock = inject(cheerClockKey, realTimerClock);
const winniebert = useTemplateRef<{
  /** The wrapper that hops. */
  el: HTMLElement | null;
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

/** Plays the boop and holds the Cheer face, from the start again when a boop is already under way. */
function boop() {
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
</script>

<template>
  <UiTooltip
    v-slot="{ trigger }"
    :text="NAME"
    :describes="false"
  >
    <button
      v-bind="triggerAttrs(trigger, attrs)"
      type="button"
      :aria-label="NAME"
      class="relative cursor-pointer appearance-none rounded-[50%] border-0 bg-transparent p-0 focus-visible:outline-[length:var(--focus-width)] focus-visible:outline-offset-[var(--focus-offset)] focus-visible:outline-focus focus-visible:outline-solid"
      @click="boop()"
    >
      <UiWinniebert
        ref="winniebert"
        :mood="face"
        :size="size"
      />
    </button>
  </UiTooltip>
</template>
