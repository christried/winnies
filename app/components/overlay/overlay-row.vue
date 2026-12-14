<script setup lang="ts">
import type { Language } from "#shared/constants";
import type { OverlaySettings } from "#shared/schemas/overlay-settings";
import type { WinnieState } from "#shared/utils/winnie-state";
import type { FatigueStage } from "~/utils/motion/types";
import type { OverlayRowChallenge } from "~/utils/overlay-card";
import type { OverlayRowTeam } from "~/utils/overlay-look/players";
import type { RowLives } from "~/utils/shared-view";
import { OVERLAY_SETTINGS_DEFAULTS } from "#shared/schemas/overlay-settings";
import { faceMood, FATIGUE_STAGES } from "#shared/utils/mood";
import { challengeRowLook } from "~/utils/challenge-row";
import { overlayCounter } from "~/utils/overlay-card";
import { overlayRowParts } from "~/utils/overlay-look/shows";

// One row of the Overlay's corner card (#447, #184; the handoff's `overlay-row`, drawn on OverlayFrame.dc.html's corner
// rows, which win over the reference CSS): Face · game · Counter · Challenge Timer. Read-only and presentational: props
// in, nothing out.
//
// What shows (#689, frame 29e): the Owner's settings leave a part out (`overlayRowParts`), and it leaves no gap. The Win
// Condition takes a line under the game and the Pinned marker a Lilac disc before it, when they are on (off by
// default). The Players' chips or All (#695) take a line under them, while the Winnie has Players on and the settings
// show them; never on a Won row. Without the Challenge Timers the row tightens: 58px tall, 5px above and below, a 42px Face. Without the
// Faces the game starts the row, 20px in. Never a Note.
//
// Every state has a colour, a mark and a word: running is the pink surface, its ring and the `timer` badge on the Face;
// Won the Matcha surface and the `check` badge; the word is for a screen reader only, as the stream reads the marks.
//
// A Gauntlet's row (spec #698, #737; frame 25i) is handed in as it stands in the Run, its Losses and time the Run's with
// no totals; with Lives Per Challenge an Open row shows its own Lives (`UiLifePill`) before its pills.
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
//
// Minimal (spec #653, #720; frame 26j, the kit's `ov-row`): 12px corners and a 1px line, no lip; running is the 3px
// ring with no glow, Won the Won surface with its 1px line, and for the stamp's time after a Won (`justWon`) a 3px green
// ring. The Faces are off in Minimal, so the state's mark (`ov-smark`, a 28px disc: `timer` on the ring, `check` on
// Matcha) stands before the game; the pills are flat.

const props = withDefaults(defineProps<{
  /** The Challenge the row shows */
  challenge: OverlayRowChallenge;
  /** Where its Winnie stands: every Face is Party while the Winnie is Complete */
  winnieState: WinnieState;
  /** The language its words are in: the card's (#545) */
  language: Language;
  /** Its Winnie tracks Losses (#620): the row shows the Challenge's */
  trackLosses?: boolean;
  /** The Owner's Overlay settings (#689): which parts show; today's by default */
  settings?: OverlaySettings;
  /** Its Players' chips or All (#695), under the game; null for none */
  team?: OverlayRowTeam | null;
  /** A Gauntlet's row's own Lives, Per Challenge (#737); none otherwise */
  lives?: RowLives;
  /** Minimal's Won moment (#720): the row was just Won, and wears the green ring while its stamp's time runs */
  justWon?: boolean;
}>(), {
  justWon: false,
  lives: undefined,
  trackLosses: false,
  team: null,
  settings: () => OVERLAY_SETTINGS_DEFAULTS,
});

const vLoop = useLoopDirective();
const look = useLook();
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

const rowLook = computed(() => challengeRowLook(props.challenge));
const mood = computed(() => faceMood(props.challenge, { state: props.winnieState, now: clock.now.value }));
const counter = computed(() => overlayCounter(props.challenge));
const parts = computed(() => overlayRowParts(props.challenge, props.settings, props.trackLosses));
/** The row's columns: the Face's if it shows, the game's, the pills', and the Challenge Timer's if it shows. */
const COLUMNS = {
  "face-timer": "grid-cols-[48px_minmax(0,1fr)_auto_auto] pl-[9px]",
  "face": "grid-cols-[42px_minmax(0,1fr)_auto] pl-[9px]",
  "timer": "grid-cols-[minmax(0,1fr)_auto_auto] pl-5",
  "": "grid-cols-[minmax(0,1fr)_auto] pl-5",
} as const;
const columns = computed(() => COLUMNS[([parts.value.face && "face", parts.value.timer && "timer"].filter(Boolean).join("-")) as keyof typeof COLUMNS]);
const t = useTranslateIn(() => props.language);
const word = computed(() => ({
  open: "",
  running: t("overlay.row.running"),
  won: t("overlay.row.won"),
})[rowLook.value.state]);

// The prototype's row surfaces (OverlayFrame.dc.html `renderVals`): the running row's 3px ring and lip, the Won row's
// flat Matcha lip, the raised surface with its border otherwise.
const SURFACE_CLASSES = {
  open: "bg-(--ov-row) [box-shadow:0_4px_0_-1px_var(--ov-row-lip),inset_0_0_0_2px_var(--ov-border)] minimal:[box-shadow:inset_0_0_0_1px_var(--ov-border)]",
  running: "bg-(--ov-run) [box-shadow:0_0_0_3px_var(--ov-ring),0_6px_0_0_var(--ov-run-lip)] minimal:[box-shadow:0_0_0_3px_var(--ov-ring)]",
  won: "bg-won-surface [box-shadow:0_4px_0_-1px_var(--color-won-surface-lip)] minimal:[box-shadow:inset_0_0_0_1px_var(--color-won-surface-lip)]",
} as const;
/** Minimal's mark of a state before the game (the kit's `ov-smark`): its glyph and its disc. */
const MARKS = {
  running: { icon: "timer", class: "bg-(--ov-ring) text-(--ov-accent-ink)" },
  won: { icon: "check", class: "bg-won text-on-accent" },
} as const;
const mark = computed(() => look.value === "minimal" && !parts.value.face && rowLook.value.state !== "open"
  ? MARKS[rowLook.value.state]
  : null);

// T07: a running Face beats at its Fatigue stage on every beat of the surface clock, as on the Workspace's row.
useBeat((beat) => {
  if (rowLook.value.state !== "running")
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
    :data-state="rowLook.state"
    :data-just-won="justWon || undefined"
    class="relative grid items-center gap-3 rounded-[33px] pr-5 minimal:rounded-[12px] minimal:pl-[18px]"
    :class="[
      SURFACE_CLASSES[rowLook.state],
      columns,
      parts.tight ? 'min-h-[58px] py-[5px]' : 'min-h-(--overlay-row-h) py-2',
    ]"
  >
    <!-- A06: the running row's glow, the prototype's inset, blur and spread; at rest and in the server's render it is the
         static glow at the prototype's .6. -->
    <span
      v-if="rowLook.state === 'running' && look === 'kawaii'"
      v-loop="'ring'"
      data-ring
      aria-hidden="true"
      class="pointer-events-none absolute -inset-1.5 rounded-[39px] opacity-60 [box-shadow:0_0_22px_6px_var(--ov-accent)]"
    />

    <span
      v-if="parts.face"
      data-row-face
      class="relative flex origin-[50%_100%]"
    >
      <UiFace
        ref="face"
        :mood="mood"
        :size="parts.tight ? 42 : 48"
        still-tear
      />
      <!-- The state's badge on the Face's corner: `timer` while running, `check` once Won. -->
      <span
        v-if="rowLook.state !== 'open'"
        data-badge
        aria-hidden="true"
        class="absolute -right-[7px] -bottom-[5px] flex size-[26px] items-center justify-center rounded-round text-[19px]"
        :class="rowLook.state === 'won'
          ? 'bg-won text-on-accent [box-shadow:0_0_0_3px_var(--color-won-surface)]'
          : 'bg-(--ov-accent) text-(--ov-accent-ink) [box-shadow:0_0_0_3px_var(--ov-run)]'"
      >
        <UiIcon
          :name="rowLook.state === 'won' ? 'check' : 'timer'"
          fill
          :weight="700"
          style="font-size: 19px"
        />
      </span>
    </span>

    <span
      data-row-game
      class="relative flex min-w-0 flex-col gap-0.5"
    >
      <span
        data-game
        class="line-clamp-2 min-w-0 font-display text-(length:--overlay-game-size)/[1.4] [font-weight:var(--font-weight-display)] wrap-anywhere"
      ><span
        v-if="mark"
        data-state-mark
        :data-state="rowLook.state"
        aria-hidden="true"
        class="mr-2 inline-flex size-[28px] items-center justify-center rounded-round align-[-4px]"
        :class="mark.class"
      ><UiIcon
        :name="mark.icon"
        fill
        :weight="600"
        style="font-size: 18px"
      /></span><span
        v-if="parts.pin"
        data-pin
        aria-hidden="true"
        class="mr-2 inline-flex size-[30px] items-center justify-center rounded-round bg-pinned align-[-3px] text-on-accent [box-shadow:0_3px_0_-1px_var(--color-pinned-lip)] minimal:shadow-none"
      ><UiIcon
        name="push_pin"
        fill
        :weight="600"
        style="font-size: 20px"
      /></span>{{ challenge.game }}<span class="sr-only">{{ word }}<template v-if="parts.pin">{{ t("overlay.row.pinned") }}</template></span></span>
      <!-- The Win Condition (#689): one line in the body face, then an ellipsis. -->
      <span
        v-if="parts.condition"
        data-condition
        class="truncate font-body text-[17px]/[1.35] font-extrabold text-(--ov-soft)"
      >{{ parts.condition }}</span>
      <OverlayPlayerChips
        v-if="team"
        :team="team"
        :language="language"
      />
    </span>

    <div
      data-row-end
      class="relative flex items-center justify-end gap-2"
    >
      <UiLifePill
        v-if="lives"
        v-bind="lives"
        :language="language"
      />
      <span
        v-if="parts.losses"
        data-losses-pill
        class="flex h-10 shrink-0 items-center gap-1 rounded-[20px] bg-danger-surface pr-3 pl-2 font-display text-[21px] leading-none [font-weight:var(--font-weight-display)] whitespace-nowrap text-(--ov-loss-ink) [box-shadow:inset_0_0_0_2px_var(--color-danger)] minimal:rounded-[10px] minimal:[box-shadow:inset_0_0_0_1px_var(--color-danger)]"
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
        v-if="counter && parts.counter"
        data-counter
        class="flex h-10 shrink-0 items-center gap-[5px] overflow-hidden rounded-[20px] px-3.5 font-display text-[21px] leading-none [font-weight:var(--font-weight-display)] whitespace-nowrap minimal:rounded-[10px]"
        :class="counter.over > 0
          ? 'bg-complete text-on-accent [box-shadow:0_3px_0_-1px_var(--color-complete-lip)] minimal:[box-shadow:inset_0_0_0_1px_var(--color-complete-lip)]'
          : counter.full
            ? 'bg-won text-on-accent [box-shadow:0_3px_0_-1px_var(--color-won-lip)] minimal:[box-shadow:inset_0_0_0_1px_var(--color-won-lip)]'
            : 'bg-(--ov-well) text-(--ov-ink) shadow-well'"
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
    <div
      v-if="parts.timer"
      data-row-time
      class="relative flex justify-end [--timer-row-size:26px]"
    >
      <UiTotalTimer
        variant="row"
        in-overlay
        :timer="challenge"
        :state="rowLook.timer"
        :label="t('overlay.challengeTimer', { game: challenge.game })"
      />
    </div>
  </div>
</template>
