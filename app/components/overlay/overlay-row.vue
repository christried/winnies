<script setup lang="ts">
import type { Language } from "#shared/constants";
import type { WinnieState } from "#shared/utils/winnie-state";
import type { FatigueStage } from "~/utils/motion/types";
import type { OverlayRowChallenge } from "~/utils/overlay-card";
import { faceMood, FATIGUE_STAGES } from "#shared/utils/mood";
import { challengeRowLook } from "~/utils/challenge-row";
import { overlayCounter } from "~/utils/overlay-card";

// One row of the Overlay's corner card (#447, #184; the handoff's `overlay-row`, drawn on OverlayFrame.dc.html's corner
// rows, which win over the reference CSS): Face · game · Counter · Challenge Timer. No Win Condition and no Pinned word:
// Pinned only orders the rows. Read-only and presentational: props in, nothing out.
//
// Every state has a colour, a mark and a word: running is the pink surface, its ring and the `timer` badge on the Face;
// Won the Matcha surface and the `check` badge; the word is for a screen reader only, as the stream reads the marks.
//
// Long content (18i): the game wraps to two lines and is then cut with an ellipsis, with no tooltip. The Counter's and
// the timer's columns are `auto` and never shrink; only the game's `minmax(0, 1fr)` does.
//
// A Counter past its Target (#621) has a Butter well and the gold sticker of its Overshoot in it.
//
// While its Winnie tracks Losses (#620) the row shows the Challenge's before its Counter, in the Shared View's danger pill
// (frame 06a draws no Overlay): `heart_broken` and the count, its word for a screen reader only, as the card is narrow.
//
// Motion: a started row gets its ring, which breathes (A06, `v-loop`); a count or Losses that change roll (R23); the Face plays
// its own change of Mood and beats on the clock (T07), and Glum's tear stands still (32d: no give-up moment here, and
// the tear's `well` is off as in Calm); the Challenge Timer ticks as T06. Nothing else moves here: the
// Won moment with its stamp is #449's, and it finds the row by `data-row`.

const props = defineProps<{
  /** The Challenge the row shows */
  challenge: OverlayRowChallenge;
  /** Where its Winnie stands: every Face is Party while the Winnie is Complete */
  winnieState: WinnieState;
  /** The language its words are in: the card's (#545) */
  language: Language;
  /** Its Winnie tracks Losses (#620): the row shows the Challenge's */
  trackLosses?: boolean;
}>();

const vLoop = useLoopDirective();
const m = useWinniesMotion();
const clock = useSurfaceClock();

/** What the Face exposes (`ui/face.vue`). */
interface FaceHandle {
  /** The disc */
  el: HTMLElement | null;
}
const face = useTemplateRef<FaceHandle>("face");
const count = useTemplateRef<HTMLElement>("count");
const losses = useTemplateRef<HTMLElement>("losses");

const look = computed(() => challengeRowLook(props.challenge));
const mood = computed(() => faceMood(props.challenge, { state: props.winnieState, now: clock.now.value }));
const counter = computed(() => overlayCounter(props.challenge));
const t = useTranslateIn(() => props.language);
const word = computed(() => ({
  open: "",
  running: t("overlay.row.running"),
  won: t("overlay.row.won"),
})[look.value.state]);

// The prototype's row surfaces (OverlayFrame.dc.html `renderVals`): the running row's 3px ring and lip, the Won row's
// flat Matcha lip, the raised surface with its border otherwise.
const SURFACE_CLASSES = {
  open: "bg-surface-raised [box-shadow:0_4px_0_-1px_var(--color-lip),inset_0_0_0_2px_var(--color-border)]",
  running: "bg-running-surface [box-shadow:0_0_0_3px_var(--color-running-ring),0_6px_0_0_var(--color-running-lip)]",
  won: "bg-won-surface [box-shadow:0_4px_0_-1px_var(--color-won-surface-lip)]",
} as const;

// T07: a running Face beats at its Fatigue stage on every beat of the surface clock, as on the Workspace's row.
useBeat((beat) => {
  if (look.value.state !== "running")
    return;
  const stage = (FATIGUE_STAGES as readonly string[]).indexOf(mood.value);
  if (stage < 0)
    return;
  m.beat(face.value?.el ?? null, stage as FatigueStage, beat !== "sec");
});

// R23: a count or a Loss the poll brought rolls; a first render draws its end state.
watch(() => props.challenge.count, (now, before) => {
  if (now !== before)
    m.roll(count.value, Math.sign(now - before));
}, { flush: "post" });
watch(() => props.challenge.losses, (now, before) => {
  if (now !== before)
    m.roll(losses.value, Math.sign(now - before));
}, { flush: "post" });
</script>

<template>
  <div
    role="listitem"
    :data-row="challenge.id"
    :data-state="look.state"
    class="relative grid min-h-(--overlay-row-h) grid-cols-[48px_minmax(0,1fr)_auto_auto] items-center gap-3 rounded-[33px] py-2 pr-5 pl-[9px]"
    :class="SURFACE_CLASSES[look.state]"
  >
    <!-- A06: the running row's glow, the prototype's inset, blur and spread; at rest and in the server's render it is the
         static glow at the prototype's .6. -->
    <span
      v-if="look.state === 'running'"
      v-loop="'ring'"
      data-ring
      aria-hidden="true"
      class="pointer-events-none absolute -inset-1.5 rounded-[39px] opacity-60 [box-shadow:0_0_22px_6px_var(--color-accent)]"
    />

    <span class="relative flex origin-[50%_100%]">
      <UiFace
        ref="face"
        :mood="mood"
        :size="48"
        still-tear
      />
      <!-- The state's badge on the Face's corner: `timer` while running, `check` once Won. -->
      <span
        v-if="look.state !== 'open'"
        data-badge
        aria-hidden="true"
        class="absolute -right-[7px] -bottom-[5px] flex size-[26px] items-center justify-center rounded-round text-[19px] text-on-accent"
        :class="look.state === 'won'
          ? 'bg-won [box-shadow:0_0_0_3px_var(--color-won-surface)]'
          : 'bg-accent [box-shadow:0_0_0_3px_var(--color-running-surface)]'"
      >
        <UiIcon
          :name="look.state === 'won' ? 'check' : 'timer'"
          fill
          :weight="700"
          style="font-size: 19px"
        />
      </span>
    </span>

    <span
      data-game
      class="relative line-clamp-2 min-w-0 font-display text-(length:--overlay-game-size)/[1.4] [font-weight:var(--font-weight-display)] wrap-anywhere"
    >{{ challenge.game }}<span class="sr-only">{{ word }}</span></span>

    <div class="relative flex items-center justify-end gap-2">
      <span
        v-if="trackLosses"
        data-losses-pill
        class="flex h-10 shrink-0 items-center gap-1 rounded-[20px] bg-danger-surface pr-3 pl-2 font-display text-[21px] leading-none [font-weight:var(--font-weight-display)] whitespace-nowrap text-danger-text [box-shadow:inset_0_0_0_2px_var(--color-danger)]"
      >
        <UiIcon
          name="heart_broken"
          fill
          style="font-size: 20px"
        />
        <!-- The window clips the roll (R23). -->
        <span class="inline-flex h-6 items-center overflow-hidden"><span
          ref="losses"
          data-losses
          class="inline-block"
        >{{ challenge.losses }}</span></span>
        <span
          data-losses-word
          class="sr-only"
        >{{ " " }}{{ t("ui.lossCounter.word", {}, challenge.losses) }}</span>
      </span>
      <span
        v-if="counter"
        data-counter
        class="flex h-10 shrink-0 items-center gap-[5px] overflow-hidden rounded-[20px] px-3.5 font-display text-[21px] leading-none [font-weight:var(--font-weight-display)] whitespace-nowrap"
        :class="counter.over > 0
          ? 'bg-complete text-on-accent [box-shadow:0_3px_0_-1px_var(--color-complete-lip)]'
          : counter.full
            ? 'bg-won text-on-accent [box-shadow:0_3px_0_-1px_var(--color-won-lip)]'
            : 'bg-surface-sunken text-text shadow-well'"
      >
        <span
          ref="count"
          data-count
          class="inline-block"
        >{{ counter.count }}</span>
        <span>/ {{ counter.target }}</span>
        <!-- The Overshoot (#621, 07a): the gold sticker inside the well, as OverlayFrameP6 draws it, and its words for a screen reader. -->
        <template v-if="counter.over > 0">
          <span
            data-over
            aria-hidden="true"
            class="ml-1.5 flex h-[26px] items-center rounded-[13px] bg-highlight-gold px-[9px] text-[16px] leading-none text-(--p-cocoa-900) [box-shadow:0_0_0_2px_var(--color-keyline)]"
          >+{{ counter.over }}</span>
          <span class="sr-only">{{ t("ui.counter.over", { count: counter.over }) }}</span>
        </template>
      </span>
    </div>

    <!-- The prototype's 26px row timer, on the row variant's 0.66em and 0.34em slots. -->
    <div class="relative flex justify-end [--timer-row-size:26px]">
      <UiTotalTimer
        variant="row"
        in-overlay
        :timer="challenge"
        :state="look.timer"
        :label="t('overlay.challengeTimer', { game: challenge.game })"
      />
    </div>
  </div>
</template>
