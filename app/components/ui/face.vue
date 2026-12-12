<script setup lang="ts">
import type { FaceMood } from "#shared/utils/mood";
import { FATIGUE_STAGES } from "#shared/utils/mood";
import { faceDiscColours } from "~/utils/face";

// The Face (#408): the handoff's `face-disc` (03-components.md; ClayFace.dc.html's `disc`), a Mood's features on a clay
// disc of the Mood's colour. It draws the Mood it is given and works out none: `faceMood` (shared/utils/mood.ts) does.
// Decorative: hidden from assistive technology, with no role and no name; the row's words carry the meaning.
//
// Motion on a change of Mood, none on the first render and none under reduced motion (the engine creates nothing then):
// - one Fatigue stage to the next: T08, `m.stageChange` (the jelly and the puff).
// - into a Won Mood or Party: nothing here. C01 pops the Face of a Challenge that is marked Won (`playWon`, the row
//   hands it this element), and C02 is the moment of Complete.
// - into Glum (a Given up Winnie, spec #763): nothing here. Where the give-up moment plays (C06, C07), the surface asks
//   the Face in view for its part (`sigh`); anywhere else, the Overlay included, Glum simply shows.
// - any other change (Ready to Fired up, a pause into Snooze, a reset back to Ready, an un-won, a pick up again out of
//   Glum): the face's jelly, as R34 plays it on a reset (`m.jelly("resp", face, 0.7)`).
// The Fatigue beat (T07) runs on the surface clock's beat, which the row reads: it calls `m.beat` on `el`.
const props = withDefaults(defineProps<{
  /** The Mood to draw, from `faceMood` */
  mood: FaceMood;
  /** The disc's diameter in px: 50 on a row and in the edit card (03-components.md: "50 in the final grid") */
  size?: number;
  /** Glum's tear stands still: the Overlay's (04-motion-and-sound.md Part 14) */
  stillTear?: boolean;
}>(), { size: 50, stillTear: false });

const m = useWinniesMotion();
const el = useTemplateRef<HTMLElement>("el");
const glumLayer = useTemplateRef<HTMLElement>("glumLayer");

const MOTIONLESS: ReadonlySet<FaceMood> = new Set<FaceMood>([
  "too-easy",
  "won",
  "finally",
  "party",
  "glum",
]);
const isStage = (mood: FaceMood) => (FATIGUE_STAGES as readonly string[]).includes(mood);

// The give-up moment (C06, C07) holds the Mood the Face had until its droop is 45 % through: the art, and the disc until
// the Glum one has faded in over it. A new Mood meanwhile ends the hold.
const heldArt = ref<FaceMood | null>(null);
const heldDisc = ref<FaceMood | null>(null);
let before: FaceMood | null = null;
let sighs = 0;
let mounted = true;
onBeforeUnmount(() => {
  mounted = false;
});
watch(() => props.mood, (_, prev) => {
  before = prev;
  sighs++;
  heldArt.value = null;
  heldDisc.value = null;
}, { flush: "sync" });

watch(() => props.mood, (next, prev) => {
  if (isStage(next) && isStage(prev))
    m.stageChange(el.value);
  else if (!MOTIONLESS.has(next))
    m.jelly("resp", el.value, 0.7);
}, { flush: "post" });

/** The droop's length and where in it the art turns Glum (04-motion-and-sound.md Part 14). */
const DROOP_MS = 570;
const TURN_AT = 0.45;

/**
 * The Face's part of the give-up moment: called in the render that turned it Glum, it shows its old Mood again, droops
 * after `delay` ms, turns Glum at the droop's 45 % and fades its Glum disc in. Nothing under reduced motion or when it has
 * not just turned Glum.
 * @param delay when its droop starts, in ms from now
 */
async function sigh(delay: number) {
  const from = before;
  if (!m.on("cel") || props.mood !== "glum" || from === null || from === "glum")
    return;
  const id = ++sighs;
  heldArt.value = from;
  heldDisc.value = from;
  m.faceDroop(el.value, delay);
  await m.wait(delay + DROOP_MS * TURN_AT);
  if (!mounted || id !== sighs)
    return;
  heldArt.value = null;
  await nextTick();
  await m.done(m.discIn(glumLayer.value));
  if (mounted && id === sighs)
    heldDisc.value = null;
}

useGiveUpFace({
  el: () => el.value,
  sigh: delay => void sigh(delay),
});

const art = computed(() => heldArt.value ?? props.mood);

/**
 * ClayFace's disc: the lip (`--face-lip`) under it, and the highlight and the shade inside it, which grow with the size.
 * @param mood the Mood whose colours it takes
 * @returns the disc's colours and shadows
 */
function discStyle(mood: FaceMood) {
  const { disc, lip } = faceDiscColours(mood);
  const s = props.size;
  const px = (k: number) => `${Math.round(s * k)}px`;
  return {
    background: disc,
    boxShadow: `0 var(--face-lip) 0 -1px ${lip}, inset 0 ${px(0.07)} ${px(0.09)} rgba(255,255,255,.7), inset 0 -${px(0.05)} ${px(0.08)} rgba(0,0,0,.08)`,
  };
}
const style = computed(() => ({
  width: `${props.size}px`,
  height: `${props.size}px`,
  ...discStyle(heldDisc.value ?? props.mood),
}));

defineExpose({
  /** The Face's element: the target of C01's pop (`playWon`'s `face`) and of the Fatigue beat (`m.beat`). */
  el,
});
</script>

<template>
  <span
    ref="el"
    aria-hidden="true"
    data-face
    :data-mood="art"
    class="relative inline-block shrink-0 origin-bottom rounded-round"
    :style="style"
  >
    <!-- The give-up moment's Glum disc, over the old one while it fades in, from the moment the art turns. -->
    <span
      v-if="heldDisc && !heldArt"
      ref="glumLayer"
      class="absolute inset-0 rounded-round"
      :style="discStyle(mood)"
    />
    <UiFaceArt
      class="relative"
      :mood="art"
      :still-tear="stillTear"
    />
  </span>
</template>
