<script setup lang="ts">
import type { FatigueStage } from "~/utils/motion/types";
import type { WinniebertFace } from "~/utils/winniebert";
import { FATIGUE_STAGES } from "#shared/utils/mood";
import { isPhoneWidth } from "~/utils/phone-width";
import { winniebertLook } from "~/utils/winniebert";

// Winniebert (#409): the handoff's mascot (03-components.md `nini`, 05-assets.md § Mascot) built in layers as
// ClayFace.dc.html builds it: the mochi body, its grain, the headband and the crown, and the Mood's face layer
// (`UiFaceArt`) at left 19 %, top 30 %, 62 % of the body's width. It draws the Mood it is given and works out none:
// `winniebertMood` (shared/utils/mood.ts) does. Cheer is asked for from outside, after a Won (`cheer()`).
// Decorative: hidden from assistive technology, with no role and no name.
//
// Motion, all of it the engine's and none of it under reduced motion (WinniesWorkspace.dc.html's `data-nini` wrapper
// breathes and moves, its `data-nbeat` wrapper beats):
// - A03 breathe on the outer wrapper, or the slower Snooze loop in Snooze, or the Glum loop in Glum (spec #763).
// - T07 the Fatigue beat on the inner wrapper at every beat of the surface clock while a Fatigue stage shows, unless
//   `beat` is false.
// - T08 the stage change on the inner wrapper when one Fatigue stage follows another.
// - C01's Cheer: the hop, and the Cheer face for `--dur-cheer`, then the given Mood again (`cheer()`).
// - C02's double jump and its 50-particle burst (`celebrate()`).
// - C06's give-up moment (`sigh()`, 04-motion-and-sound.md Part 14): called in the render that turned him Glum, he shows
//   the face he had, breathes in, turns Glum, sighs three Mist puffs, wells his tear and settles; then the Glum loop and
//   the tear's welling start.
// Any other change of Mood draws the new one with no motion of its own.
//
// Under Calm (#693, `m.calm()`: a Calm Overlay) he stands still in his Mood (#694, `04-motion-and-sound.md` Part 9): the
// engine stops his breathing (`CALM_OFF`) and his hop and jump; he plays no beat and no stage change. His face still
// changes.
const props = withDefaults(defineProps<{
  /** The Mood to draw, from `winniebertMood`; Cheer too, for a caller that holds it itself */
  mood: WinniebertFace;
  /** The body's width in px: 180 in the summary and on the welcome (`--winniebert-workspace`), 150 as the 404's zero, 170 on the 500 page */
  size?: number;
  /** False to leave the headband off a Fatigue stage, as the 500 page's Sweating */
  headband?: boolean;
  /** False to stand still on the clock's beat at a Fatigue stage: the 500 page's, which the prototype gives no beat wrapper */
  beat?: boolean;
}>(), { size: 180, headband: true, beat: true });

const m = useWinniesMotion();
const vLoop = useLoopDirective();
const outer = useTemplateRef<HTMLElement>("outer");
const inner = useTemplateRef<HTMLElement>("inner");

// ClayFace's grain: two dot fields on the body.
const GRAIN = "radial-gradient(rgba(74,43,58,.045) 1px,rgba(0,0,0,0) 1.6px) 0 0/5px 5px,radial-gradient(rgba(255,255,255,.3) 1px,rgba(0,0,0,0) 1.6px) 2px 3px/7px 7px";

const cheering = ref(false);
// The give-up moment's hold: the face he had until the breath's top, and his loop and still tear until he has settled.
const held = ref<WinniebertFace | null>(null);
const sighing = ref<WinniebertFace | null>(null);
// Party beats Cheer: the Won that completes the Winnie goes straight to Party.
const face = computed<WinniebertFace>(() => {
  if (held.value)
    return held.value;
  return cheering.value && props.mood !== "party"
    ? "cheer"
    : props.mood;
});
/**
 * The loop his outer wrapper breathes in.
 * @param mood the face he shows
 * @returns Snooze's or Glum's slower one, or A03's breathe
 */
function loopOf(mood: WinniebertFace) {
  return mood === "snooze" || mood === "glum"
    ? mood
    : "breathe";
}
const loop = computed(() => loopOf(sighing.value ?? face.value));
const look = computed(() => winniebertLook(face.value, { size: props.size, headband: props.headband }));
const stage = computed(() => FATIGUE_STAGES.indexOf(face.value as typeof FATIGUE_STAGES[number]));

// The give-up moment shows the face he had before; a new Mood, a refused give up's too, ends its hold and stops it.
const hold = useGlumHold(() => props.mood, () => {
  held.value = null;
  sighing.value = null;
});

watch(() => props.mood, (next, prev) => {
  const isStage = (mood: WinniebertFace) => (FATIGUE_STAGES as readonly string[]).includes(mood);
  if (!m.calm() && isStage(next) && isStage(prev))
    m.stageChange(inner.value);
}, { flush: "post" });

useBeat((tick) => {
  if (props.beat && !m.calm() && stage.value >= 0)
    m.beat(inner.value, stage.value as FatigueStage, tick !== "sec");
});

// Each Cheer restarts the wait, and only the latest one ends it.
let cheers = 0;
let mounted = true;
onBeforeUnmount(() => {
  mounted = false;
});

/**
 * Cheers for a Won: the hop, and the Cheer face for `--dur-cheer`, then the given Mood again. Under reduced motion the
 * token is 0ms, so the Mood never leaves.
 */
async function cheer() {
  if (!m.on("cel"))
    return;
  const id = ++cheers;
  cheering.value = true;
  m.winniebertHop(outer.value);
  await m.wait(m.T().D.cheer);
  if (mounted && id === cheers)
    cheering.value = false;
}

/** The Complete moment's part of Winniebert (C02): the double jump and the burst around it, 30 particles on a phone (#673). */
function celebrate() {
  m.winniebertJump(outer.value);
  m.burst("cel", outer.value, {
    n: isPhoneWidth()
      ? 30
      : 50,
    size: 30,
    spread: 520,
    cone: 3,
    gravity: 160,
    dur: m.T().D.celebrate,
  });
}

/** When the moment's parts start, in ms from the breath's start (04-motion-and-sound.md Part 14, from 160 ms). */
const TURN = 280;
const PUFFS = 320;
const TEAR = 740;
const REST = 1500;

/**
 * Winniebert's part of the give-up moment (C06, C07): called in the render that turned him Glum, he shows the face he
 * had, and `delay` ms later breathes in, turns Glum at the breath's top, sighs three Mist puffs (.55 as big on a phone),
 * wells his tear and settles; then the Glum loop and the tear's welling start. Nothing under reduced motion or with the
 * Celebratory tier off, or when he has not just turned Glum.
 * @param delay when his breath starts, in ms from now
 * @returns when he has settled
 */
async function sigh(delay: number) {
  const moment = hold.begin();
  if (!moment)
    return;
  held.value = moment.from;
  sighing.value = moment.from;
  await m.wait(delay);
  if (!moment.still())
    return;
  moment.keep(m.winniebertSigh(inner.value));
  moment.keep(m.sighPuffs(inner.value, {
    k: isPhoneWidth()
      ? 0.55
      : 1,
    delay: PUFFS,
  }));
  await m.wait(TURN);
  if (!moment.still())
    return;
  held.value = null;
  await nextTick();
  moment.keep(m.tearIn(inner.value?.querySelector<HTMLElement>("[data-face-accent]"), TEAR - TURN));
  await m.wait(REST - TURN);
  if (moment.still())
    sighing.value = null;
}

defineExpose({
  /** The outer wrapper, the one that breathes, hops and jumps. */
  el: outer,
  cheer,
  celebrate,
  sigh,
});
</script>

<template>
  <div
    ref="outer"
    v-loop="loop"
    aria-hidden="true"
    data-winniebert
    :data-mood="face"
    class="relative inline-block shrink-0 origin-bottom"
  >
    <div
      ref="inner"
      class="relative origin-bottom"
      :style="{ width: `${size}px`, height: `${look.height}px` }"
    >
      <div
        class="absolute inset-0 rounded-mochi"
        :style="{ background: look.background, boxShadow: look.boxShadow }"
      />
      <div
        class="pointer-events-none absolute inset-0 rounded-mochi"
        :style="{ background: GRAIN }"
      />
      <div
        v-if="look.band"
        data-winniebert-band
        class="absolute inset-x-[8%] h-[11%] rounded-pill bg-(--p-winniebert-band) shadow-[inset_0_-3px_4px_rgba(176,23,90,.4),inset_0_2px_3px_rgba(255,220,235,.7)]"
        :style="{ top: look.band.top, rotate: look.band.rotate }"
      >
        <span class="absolute top-[-30%] right-[-9%] h-[90%] w-[22%] rotate-32 rounded-pill bg-(--p-winniebert-band)" />
        <span class="absolute top-[40%] right-[-6%] h-[80%] w-[18%] -rotate-20 rounded-pill bg-(--p-winniebert-band-knot)" />
      </div>
      <div
        v-if="look.crown"
        data-winniebert-crown
        class="absolute top-[-20%] left-[32%] h-[30%] w-[36%] -rotate-8 bg-(--p-winniebert-crown) [clip-path:polygon(0_100%,0_25%,25%_60%,50%_0,75%_60%,100%_25%,100%_100%)]"
      />
      <div class="absolute top-[30%] left-[19%] aspect-square w-[62%]">
        <UiFaceArt :mood="face" :still-tear="sighing !== null" />
      </div>
    </div>
  </div>
</template>
