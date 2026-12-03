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
// - any other change (Ready to Fired up, a pause into Snooze, a reset back to Ready, an un-won): the face's jelly, as
//   R34 plays it on a reset (`m.jelly("resp", face, 0.7)`).
// The Fatigue beat (T07) runs on the surface clock's beat, which the row reads: it calls `m.beat` on `el`.
const props = withDefaults(defineProps<{
  /** The Mood to draw, from `faceMood` */
  mood: FaceMood;
  /** The disc's diameter in px: 50 on a row and in the edit card (03-components.md: "50 in the final grid") */
  size?: number;
}>(), { size: 50 });

const m = useWinniesMotion();
const el = useTemplateRef<HTMLElement>("el");

const WON_OR_PARTY: ReadonlySet<FaceMood> = new Set<FaceMood>(["too-easy", "won", "finally", "party"]);
const isStage = (mood: FaceMood) => (FATIGUE_STAGES as readonly string[]).includes(mood);

watch(() => props.mood, (next, prev) => {
  if (isStage(next) && isStage(prev))
    m.stageChange(el.value);
  else if (!WON_OR_PARTY.has(next))
    m.jelly("resp", el.value, 0.7);
}, { flush: "post" });

// ClayFace's disc: the lip (`--face-lip`) under it, and the highlight and the shade inside it, which grow with the size.
const style = computed(() => {
  const { disc, lip } = faceDiscColours(props.mood);
  const s = props.size;
  const px = (k: number) => `${Math.round(s * k)}px`;
  return {
    width: `${s}px`,
    height: `${s}px`,
    background: disc,
    boxShadow: `0 var(--face-lip) 0 -1px ${lip}, inset 0 ${px(0.07)} ${px(0.09)} rgba(255,255,255,.7), inset 0 -${px(0.05)} ${px(0.08)} rgba(0,0,0,.08)`,
  };
});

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
    :data-mood="mood"
    class="relative inline-block shrink-0 origin-bottom rounded-round"
    :style="style"
  >
    <UiFaceArt :mood="mood" />
  </span>
</template>
