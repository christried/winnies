<script setup lang="ts">
import type { WinnieState } from "#shared/utils/winnie-state";
import type { FatigueStage } from "~/utils/motion/types";
import type { SharedChallenge } from "~/utils/shared-view";
import { overshoot } from "#shared/utils/counter";
import { faceMood, FATIGUE_STAGES } from "#shared/utils/mood";
import { challengeRowLook, controlName } from "~/utils/challenge-row";

// A Challenge's row on the Shared View (#435, frame 17b; 03-components.md `challenge-row`, variant broadcast:
// read-only, no grip and no controls; SharedView.dc.html's rows). The grid is the prototype's without its state word
// (#499): Face · game and Win Condition · Counter · Challenge Timer. Presentational: the snapshot's Challenge in, nothing
// out.
//
// A Challenge with a Note shows the note button after its game (#582, frame 09b): the row's one control.
//
// Every state has a colour, a shape or icon, and a word (07-accessibility.md, "Non-colour cues"; `challengeRowLook`, as
// the Workspace's row): running is the pink surface with its ring, Won the Matcha surface with the ★ sticker, Pinned
// the tape. No state has a pill or a visible word (#499): the Challenge Timer's spoken state says running and won, and a
// visually hidden "Pinned" after the game says the pin, as the row has no menu to say it. An open row has no word: the
// handoff's "Idle" is not a glossary word (`docs/design-deviations.md`, #435).
//
// A Counter past its Target (#621, frame 07a) has a Butter well and the gold sticker of its Overshoot; a visually
// hidden "12 over target" says it.
//
// While its Winnie tracks Losses (#620, frame 06a's SharedViewP6), the row shows the Challenge's Losses before its Counter:
// `heart_broken`, the count and its word on a danger pill, read as text ("31 losses"). It is no control.
//
// Long content (spec #432): the game and the Win Condition wrap to two lines each and are then cut with an ellipsis,
// with no tooltip, which the Broadcast Dialect has none of. The Counter's and the Challenge Timer's columns never shrink.
//
// The surfaces, the ring, the tape and the sticker are the Workspace row's: Broadcast differs by its Dialect's tokens
// only (`--row-h`, `--row-radius`, `--row-ring`). The change highlight (B01, #438) goes in the `highlight` slot, over
// the row; the travel to a new Group (#439) finds the row's parts by their data attributes (`data-mid`,
// `data-sticker`, `data-tape`, `data-count`).
const props = defineProps<{
  /** The Challenge, as the snapshot carries it */
  challenge: SharedChallenge;
  /** Where its Winnie stands: every Face is Party while the Winnie is Complete */
  winnieState: WinnieState;
  /** Its Winnie tracks Losses (#620): the row shows the Challenge's */
  trackLosses?: boolean;
}>();

defineSlots<{
  /** The change highlight's ring and chip (B01), laid over the row */
  highlight?: () => unknown;
}>();

const { t } = useI18n();
const vLoop = useLoopDirective();
const m = useWinniesMotion();
const clock = useSurfaceClock();

/** What the Face exposes (`ui/face.vue`). */
interface FaceHandle {
  /** The disc */
  el: HTMLElement | null;
}
const face = useTemplateRef<FaceHandle>("face");
const mid = useTemplateRef<HTMLElement>("mid");

const look = computed(() => challengeRowLook(props.challenge));
const mood = computed(() => faceMood(props.challenge, { state: props.winnieState, now: clock.now.value }));
const hasCounter = computed(() => props.challenge.target > 0);
const full = computed(() => hasCounter.value && props.challenge.count >= props.challenge.target);
// The Overshoot: how far the count is over its Target, 0 at it and below.
const over = computed(() => overshoot(props.challenge));

const SURFACE_CLASSES = {
  open: "bg-surface shadow-raised",
  running: "bg-running-surface [box-shadow:0_0_0_var(--row-ring)_var(--color-running-ring),0_var(--lip-lg)_0_0_var(--color-running-lip),0_20px_30px_-12px_var(--color-drop)]",
  won: "bg-won-surface [box-shadow:0_5px_0_-2px_var(--color-won-surface-lip)]",
} as const;

// T07, as on the Workspace: on every beat of the surface clock a running Face beats at its Fatigue stage.
useBeat((beat) => {
  if (look.value.state !== "running")
    return;
  const stage = (FATIGUE_STAGES as readonly string[]).indexOf(mood.value);
  if (stage < 0)
    return;
  m.beat(face.value?.el ?? null, stage as FatigueStage, beat !== "sec");
});

defineExpose({
  /** The row's middle layer, for a jelly or a landing */
  mid,
  /** The Face's element */
  faceEl: computed(() => face.value?.el ?? null),
});
</script>

<template>
  <div
    :data-state="look.state"
    class="relative"
  >
    <div
      ref="mid"
      data-mid
      class="origin-bottom"
    >
      <div
        class="relative grid min-h-(--row-h) grid-cols-[44px_minmax(0,1fr)_auto_140px] items-center gap-[18px] rounded-(--row-radius) py-1.5 pr-[26px] pl-3.5 max-sm:flex max-sm:flex-wrap max-sm:gap-x-3 max-sm:gap-y-2 max-sm:py-3 max-sm:pr-3.5"
        :class="SURFACE_CLASSES[look.state]"
      >
        <!-- A06: the running row's glow breathes; at rest, in reduced motion and on the server it is the static ring. It
             sits 4px out, a third of the 12px it sat before (#500), and its corners follow the row's. -->
        <span
          v-if="look.state === 'running'"
          v-loop="'ring'"
          data-ring
          aria-hidden="true"
          class="pointer-events-none absolute -inset-1 rounded-[calc(var(--row-radius)_+_4px)] opacity-50 [box-shadow:0_0_0_var(--border-ring)_var(--color-running-ring),0_0_26px_6px_var(--color-accent)]"
        />
        <!-- The Pinned row's Lilac tape across the top-left corner (the prototype's 92 × 24, −10°), with the word
             "Pinned" on it (#500). The word only shows: the visually hidden "Pinned" after the game says it. -->
        <span
          v-if="look.tape"
          data-tape
          aria-hidden="true"
          class="pointer-events-none absolute -top-3.5 -left-3.5 flex h-6 w-[92px] [transform:rotate(-10deg)] items-center justify-center font-body text-[12px]/[1] font-[800] tracking-[.04em] text-tape-ink opacity-95 shadow-[0_2px_4px_rgba(0,0,0,.12)] select-none [background:repeating-linear-gradient(90deg,var(--color-tape)_0_10px,var(--color-tape-stripe)_10px_20px)]"
        >{{ $t("shared.list.pinned") }}</span>

        <UiFace
          ref="face"
          :mood="mood"
          :size="44"
        />

        <div class="flex min-w-0 flex-col gap-px max-sm:basis-[calc(100%-56px)]">
          <div class="flex min-w-0 items-center gap-2">
            <span
              data-name
              class="line-clamp-2 min-w-0 font-display text-[20px]/[1.4] [overflow-wrap:anywhere]"
            >{{ challenge.game }}</span>
            <!-- No pill (#499): the pin's word, for a screen reader only; the tape shows it. -->
            <span
              v-if="challenge.pinned"
              data-pinned
              class="sr-only"
            >{{ $t("shared.list.pinned") }}</span>
            <!-- The Note (#582, frame 09b): the pill after the game previews it on a resting mouse, a click pins it. It
                 names no Owner (#184). -->
            <UiNoteButton
              v-if="challenge.note"
              variant="broadcast"
              :note="challenge.note"
              :label="$t('shared.list.note', { note: challenge.note })"
              :word="$t('shared.list.noteWord')"
              :close-label="$t('shared.list.closeNote')"
            />
          </div>
          <span
            v-if="challenge.spec"
            data-spec
            class="line-clamp-2 font-body text-[15px]/[1.3] font-[500] [overflow-wrap:anywhere] text-text-muted"
          >{{ challenge.spec }}</span>
        </div>

        <div class="flex items-center justify-end gap-2.5 max-sm:empty:hidden">
          <span
            v-if="trackLosses"
            data-losses-pill
            class="flex h-10 flex-none items-center gap-1.5 rounded-[20px] bg-danger-surface pr-3.5 pl-2.5 font-display text-[18px] leading-none whitespace-nowrap text-danger-text [box-shadow:inset_0_0_0_2px_var(--color-danger)]"
          >
            <UiIcon
              name="heart_broken"
              fill
              style="font-size: 20px"
            />
            <!-- The window clips the roll of a Loss the poll brought (R23). -->
            <span class="inline-flex h-5 items-center overflow-hidden"><span data-losses class="inline-block">{{ challenge.losses }}</span></span>
            <!-- The space keeps "31 losses" one phrase in the text; the flex box draws none. -->
            {{ " " }}
            <span class="font-body text-[13px] font-[800]">{{ t("ui.lossCounter.word", {}, challenge.losses) }}</span>
          </span>
          <!-- The well clips its count, so the sticker of the Overshoot (#621, 07a) sits beside it, on the frame the two share. -->
          <span
            v-if="hasCounter"
            class="relative flex flex-none"
          >
            <span
              data-counter
              class="relative box-border flex h-10 min-w-[104px] flex-none items-center justify-center gap-[5px] overflow-hidden rounded-[20px] px-3.5 font-display text-[18px] leading-none whitespace-nowrap"
              :class="over > 0
                ? 'bg-complete text-on-accent shadow-[0_4px_0_-1px_var(--color-complete-lip)]'
                : full
                  ? 'bg-won text-on-accent shadow-[0_4px_0_-1px_var(--color-won-lip)]'
                  : 'bg-surface-sunken text-text shadow-well'"
            >
              <!-- The space between the two reads "87 / 120"; a flex box draws no space of its own, so the gap stays. -->
              <span data-count class="inline-block">{{ challenge.count }}</span>{{ " " }}<span class="opacity-80">/ {{ challenge.target }}</span>
              <span v-if="over > 0" class="sr-only">{{ t("ui.counter.over", { count: over }) }}</span>
            </span>
            <span
              v-if="over > 0"
              data-over
              aria-hidden="true"
              class="pointer-events-none absolute -top-4 -right-3.5 flex h-[26px] rotate-8 items-center rounded-[13px] bg-highlight-gold px-[9px] font-display text-[14px] leading-none whitespace-nowrap text-(--p-cocoa-900) [box-shadow:0_0_0_3px_var(--color-keyline)]"
            >+{{ over }}</span>
          </span>
        </div>

        <div class="flex justify-end max-sm:ms-auto">
          <UiTotalTimer
            variant="row"
            :timer="challenge"
            :state="look.timer"
            :label="controlName(t, t('shared.list.challengeTimer'), challenge.game)"
          />
        </div>

        <!-- A09: the Won row's ★ sticker on the Face's corner, wobbling while Won. -->
        <span
          v-if="look.state === 'won'"
          v-loop="'stick'"
          data-sticker
          aria-hidden="true"
          class="pointer-events-none absolute -top-3.5 left-10 flex size-[30px] [transform:rotate(12deg)] items-center justify-center rounded-round border-3 border-solid [border-color:var(--p-white)] bg-complete font-body text-[16px] font-[800] text-(--p-pink-700) [box-shadow:var(--shadow-sticker)]"
        >★</span>

        <slot name="highlight" />
      </div>
    </div>
  </div>
</template>
