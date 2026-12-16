<script setup lang="ts">
import type { WinnieState } from "#shared/utils/winnie-state";
import type { FatigueStage } from "~/utils/motion/types";
import type { RowWinners } from "~/utils/players";
import type { RowLives, SharedChallenge, SharedPlayer } from "~/utils/shared-view";
import { overshoot } from "#shared/utils/counter";
import { runTimer } from "#shared/utils/gauntlet";
import { faceMood, FATIGUE_STAGES } from "#shared/utils/mood";
import { elapsedSeconds, formatDuration } from "#shared/utils/timer";
import { challengeRowLook, controlName } from "~/utils/challenge-row";
import { statusChip } from "~/utils/shared-view";
import { STATE_TONES } from "~/utils/state-pill";

// A Challenge's row on the Shared View (#435, frame 17b; 03-components.md `challenge-row`, variant broadcast:
// read-only, no grip and no controls; SharedView.dc.html's rows). The grid is the prototype's without its state word
// (#499): Face · game and Variant · Counter · Challenge Timer. Presentational: the snapshot's Challenge in, nothing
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
// Long content (spec #432): the game and the Variant wrap to two lines each and are then cut with an ellipsis; a cut
// one shows in full in its tooltip, which a Viewer points at (`UiClippedText`, #823). The Counter's and the Challenge Timer's columns never shrink.
//
// The surfaces, the ring, the tape and the sticker are the Workspace row's: Broadcast differs by its Dialect's tokens
// only (`--row-h`, `--row-radius`, `--row-ring`). The change highlight (B01, #438) goes in the `highlight` slot, over
// the row; the travel to a new Group (#439) finds the row's parts by their data attributes (`data-mid`,
// `data-sticker`, `data-tape`, `data-count`).
//
// Below 640px (17b-phone, D52 and D53; #672) the row has two parts: the Face beside the game (18px) and the Variant
// (14px), each wrapping onto as many lines as it needs and never cut (spec #165 "The Shared View's lines on a
// phone"); then one wrapping line of chips, the status (Running, Paused or Won with its icon, `statusChip`; a visible
// word the Challenge Timer's spoken state already says), the Losses pill with its word, the Counter and the Note button
// (44px), with the Challenge Timer at the right. The Note opens inside the row under its chips, with a 44px close; Esc,
// the close or a press elsewhere closes it, and there is no hover preview. Each width renders its own Note button and
// the other is `display: none`.
//
// While its Winnie has Players on (spec #481, #685; frames 30g and 30g-phone) the row shows its Players' chips or All,
// read-only (`SharedPlayerChips`): on a desktop in a column of their own before the Losses and the Counter, on a phone on a
// line of their own under the game. A row without chips has the grid it always had. A Won row shows its Winners there
// (#799, `PlayerWinners`): greyed chips by the names of the Won, or the greyed All.
//
// A Gauntlet's row (spec #698, #737, frame 25h) reads the current Run as the Workspace's does (frame 25d): the Losses
// pill and the Challenge Timer show the Run's, each with its total across all Runs small and muted under it (`UiTimeTotal`),
// in a timer column of 128px; the Face reads the Run's time, so it is Ready again after a Reset. Lives Per Challenge
// add the row's own (`UiLifePill`) before the Losses. On a phone the totals take a line under the game, with the Lives
// pill ("Total 3:12:44 · 9 losses", frame 25h-phone). A Gauntlet always shows its Losses.
//
// In Minimal (spec #653, frames 26e and 26e-phone, the kit's `row`) no Face is rendered: the state mark (`UiStateMark`)
// takes its slot at 24px, a timer while Running and a check while Won, else empty. Every row shows its status chip, on a
// desktop too, after the Counter and before the Challenge Timer, and a Challenge never started says Not started. No glow
// round the running ring and no ★ sticker: a Running row is its 2px ring, a Won row its 1px line, the Pinned tape an
// upright Lilac tab with a pin, and the pills and wells have 1px edges for lips. The corners and the ring are Minimal's
// (`--row-radius`, `--row-ring` in Broadcast in Minimal), 14px on a phone.
const props = defineProps<{
  /** The Challenge, as the snapshot carries it */
  challenge: SharedChallenge;
  /** Where its Winnie stands: every Face is Party while the Winnie is Complete */
  winnieState: WinnieState;
  /** Its Winnie tracks Losses (#620): the row shows the Challenge's */
  trackLosses?: boolean;
  /** The Players on it, in the order they were put on (#685); none while Players is off and on a Won row */
  players?: readonly SharedPlayer[];
  /** The whole team plays it (All, #684): the All chip in the Players' place */
  all?: boolean;
  /** The team's colour indexes, in the order added: All's disc's slices (#798) */
  allColours?: readonly number[];
  /** A Won Challenge's Winners (#799), in the Players' place; none while Players is off */
  winners?: RowWinners | null;
  /** A Gauntlet's row (spec #698, #737): the Run's Losses and time, with the totals under them */
  inRun?: boolean;
  /** The row's own Lives, with Lives Per Challenge; none for Shared */
  lives?: RowLives;
}>();

defineSlots<{
  /** The change highlight's ring and chip (B01), laid over the row */
  highlight?: () => unknown;
}>();

const { t } = useI18n();
const look = useLook();
/** Kawaii draws the Face, the running glow and the ★ sticker; Minimal the state mark alone. */
const kawaii = computed(() => look.value === "kawaii");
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

/** The Challenge Timer the row shows: a Gauntlet's in the current Run, else the timer itself. */
const timer = computed(() => props.inRun
  ? runTimer(props.challenge, props.challenge.runStartSeconds ?? 0)
  : props.challenge);
const rowLook = computed(() => challengeRowLook({
  ...props.challenge,
  ...timer.value,
}));
/** The Losses the pill counts: a Gauntlet's in the Run, else all of them. */
const losses = computed(() => props.inRun
  ? props.challenge.runLosses ?? 0
  : props.challenge.losses);
/** A Gauntlet's total time across all Runs ("3:12:44"); none for a Standard row. */
const totalTime = computed(() => props.inRun
  ? formatDuration(elapsedSeconds(props.challenge, clock.now.value))
  : "");
const chip = computed(() => statusChip(rowLook.value.timer, look.value));

// The phone's Note (D53): open inside the row, said once in the page's polite live region as the popover's is.
const noteOpen = ref(false);
const noteId = useId();
/** What `UiNotePill` exposes. */
interface NotePillHandle {
  /** Moves the focus to the pill */
  focus: () => void;
  /** The pill's element */
  el: () => HTMLButtonElement | null;
}
const noteButton = useTemplateRef<NotePillHandle>("noteButton");
const notePanel = useTemplateRef<HTMLElement>("notePanel");
const { announce } = useLiveRegion();

/** A tap on the Note button: opens the note, or closes it. */
function toggleNote() {
  if (noteOpen.value) {
    closeNote(false);
    return;
  }
  noteOpen.value = true;
  announce(props.challenge.note ?? "");
  document.addEventListener("pointerdown", onPressElsewhere);
  window.addEventListener("keydown", onNoteKeydown);
}

/**
 * Closes the note.
 * @param focusButton the focus goes back to the Note button (Esc and the close button)
 */
function closeNote(focusButton: boolean) {
  noteOpen.value = false;
  document.removeEventListener("pointerdown", onPressElsewhere);
  window.removeEventListener("keydown", onNoteKeydown);
  if (focusButton)
    noteButton.value?.focus();
}

/**
 * A press anywhere but the note and its button closes it.
 * @param event the pointer going down somewhere on the page
 */
function onPressElsewhere(event: PointerEvent) {
  const target = event.target as Node | null;
  if (notePanel.value?.contains(target) || noteButton.value?.el()?.contains(target))
    return;
  closeNote(false);
}

/**
 * Esc closes the note, the focus back on its button.
 * @param event the key press
 */
function onNoteKeydown(event: KeyboardEvent) {
  if (event.key !== "Escape" || event.defaultPrevented)
    return;
  event.preventDefault();
  closeNote(true);
}

// A note the Owner removed closes with its button.
watch(() => props.challenge.note, (note) => {
  if (!note && noteOpen.value)
    closeNote(false);
});
onBeforeUnmount(() => closeNote(false));
const mood = computed(() => faceMood(props.challenge, { state: props.winnieState, now: clock.now.value }));
const hasCounter = computed(() => props.challenge.target > 0);
const hasChips = computed(() => !!props.winners || props.all || (props.players?.length ?? 0) > 0);
const full = computed(() => hasCounter.value && props.challenge.count >= props.challenge.target);
// The Overshoot: how far the count is over its Target, 0 at it and below.
const over = computed(() => overshoot(props.challenge));

const SURFACE_CLASSES = {
  open: "bg-surface shadow-raised",
  running: "bg-running-surface [box-shadow:0_0_0_var(--row-ring)_var(--color-running-ring),0_var(--lip-lg)_0_0_var(--color-running-lip),0_20px_30px_-12px_var(--color-drop)] minimal:[box-shadow:0_0_0_var(--row-ring)_var(--color-running-ring)]",
  won: "bg-won-surface [box-shadow:0_5px_0_-2px_var(--color-won-surface-lip)] minimal:[box-shadow:0_0_0_1px_var(--color-won-surface-lip)]",
} as const;
/** The grid's columns: the Face's 44px, or the state mark's 24px in Minimal; a column for the Players' chips when any. */
const columns = computed(() => {
  if (kawaii.value) {
    return hasChips.value
      ? "grid-cols-[44px_minmax(0,1fr)_auto_auto_140px]"
      : "grid-cols-[44px_minmax(0,1fr)_auto_140px]";
  }
  return hasChips.value
    ? "grid-cols-[24px_minmax(0,1fr)_auto_auto_140px] max-sm:grid-cols-[24px_minmax(0,1fr)_auto]"
    : "grid-cols-[24px_minmax(0,1fr)_auto_140px] max-sm:grid-cols-[24px_minmax(0,1fr)_auto]";
});

// T07, as on the Workspace: on every beat of the surface clock a running Face beats at its Fatigue stage.
useBeat((beat) => {
  if (rowLook.value.state !== "running")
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
    :data-state="rowLook.state"
    class="relative"
  >
    <div
      ref="mid"
      data-mid
      class="origin-bottom"
    >
      <div
        class="relative grid min-h-(--row-h) items-center gap-[18px] rounded-(--row-radius) py-1.5 pr-[26px] pl-3.5 max-sm:min-h-0 max-sm:grid-cols-[44px_minmax(0,1fr)_auto] max-sm:items-start max-sm:gap-x-3 max-sm:gap-y-2.5 max-sm:rounded-[30px] max-sm:py-3.5 max-sm:pr-3.5 max-sm:pl-3 max-sm:minimal:rounded-[14px]"
        :class="[SURFACE_CLASSES[rowLook.state], columns]"
      >
        <!-- A06: the running row's glow breathes; at rest, in reduced motion and on the server it is the static ring. It
             sits 4px out, a third of the 12px it sat before (#500), and its corners follow the row's. -->
        <span
          v-if="rowLook.state === 'running' && kawaii"
          v-loop="'ring'"
          data-ring
          aria-hidden="true"
          class="pointer-events-none absolute -inset-1 rounded-[calc(var(--row-radius)_+_4px)] opacity-50 [box-shadow:0_0_0_var(--border-ring)_var(--color-running-ring),0_0_26px_6px_var(--color-accent)]"
        />
        <!-- The Pinned row's Lilac tape across the top-left corner (the prototype's 92 × 24, −10°), with the word
             "Pinned" on it (#500). The word only shows: the visually hidden "Pinned" after the game says it. -->
        <span
          v-if="rowLook.tape"
          data-tape
          aria-hidden="true"
          class="pointer-events-none absolute -top-3.5 -left-3.5 flex h-6 w-[92px] [transform:rotate(-10deg)] items-center justify-center font-body text-[12px]/[1] font-[800] tracking-[.04em] text-tape-ink opacity-95 shadow-[0_2px_4px_rgba(0,0,0,.12)] select-none [background:repeating-linear-gradient(90deg,var(--color-tape)_0_10px,var(--color-tape-stripe)_10px_20px)] minimal:-top-2.5 minimal:left-[18px] minimal:h-5 minimal:w-auto minimal:[transform:none] minimal:gap-[3px] minimal:rounded-[6px] minimal:pr-2 minimal:pl-[5px] minimal:text-[11.5px] minimal:font-semibold minimal:tracking-normal minimal:opacity-100 minimal:shadow-[inset_0_0_0_1px_var(--color-pinned-lip)] minimal:[background:var(--color-pinned)]"
        ><UiIcon
          v-if="!kawaii"
          name="push_pin"
          fill
          :weight="600"
          style="font-size: 14px"
        />{{ $t("shared.list.pinned") }}</span>

        <UiFace
          v-if="kawaii"
          ref="face"
          :mood="mood"
          :size="44"
        />
        <UiStateMark
          v-else
          :state="rowLook.state === 'open' ? undefined : rowLook.state"
          class="max-sm:mt-0.5"
        />

        <div class="flex min-w-0 flex-col gap-px max-sm:col-span-2 max-sm:gap-0.5">
          <div class="flex min-w-0 items-center gap-2">
            <UiClippedText
              :text="challenge.game"
              :lines="2"
              in-broadcast
              data-name
              class="font-display text-[20px]/[1.4] [overflow-wrap:anywhere] max-sm:line-clamp-none max-sm:text-[18px]/[1.35]"
            />
            <!-- No pill (#499): the pin's word, for a screen reader only; the tape shows it. -->
            <span
              v-if="challenge.pinned"
              data-pinned
              class="sr-only"
            >{{ $t("shared.list.pinned") }}</span>
            <!-- The Note (#582, frame 09b): the pill after the game previews it on a resting mouse, a click pins it. It
                 names no Owner (#184). -->
            <span v-if="challenge.note" class="flex max-sm:hidden">
              <UiNoteButton
                variant="broadcast"
                :note="challenge.note"
                :label="$t('shared.list.note', { note: challenge.note })"
                :word="$t('shared.list.noteWord')"
                :close-label="$t('shared.list.closeNote')"
              />
            </span>
          </div>
          <UiClippedText
            v-if="challenge.spec"
            :text="challenge.spec"
            :lines="2"
            in-broadcast
            data-spec
            class="font-body text-[15px]/[1.3] font-[500] [overflow-wrap:anywhere] text-text-muted max-sm:line-clamp-none max-sm:text-[14px]/[1.4] max-sm:font-[600]"
          />
        </div>

        <!-- A Gauntlet's totals on a phone (frame 25h-phone): a line of their own under the game, with the row's Lives. -->
        <div
          v-if="inRun"
          data-row-totals
          class="hidden items-center gap-2.5 max-sm:col-span-3 max-sm:flex"
        >
          <UiLifePill v-if="lives" v-bind="lives" />
          <span class="font-body text-[12.5px] leading-none [font-weight:var(--font-weight-strong)] text-text-muted">
            {{ t("workspace.row.totals", { time: totalTime, count: challenge.losses }, challenge.losses) }}
          </span>
        </div>

        <!-- Who plays it (#685): before the Losses and the Counter; on a phone a line of its own under the game. -->
        <PlayerWinners
          v-if="winners"
          :winners="winners"
          class="justify-end max-sm:col-span-3 max-sm:justify-start"
        />
        <SharedPlayerChips
          v-else-if="hasChips"
          :players="players ?? []"
          :all="all"
          :all-colours="allColours"
          class="justify-end max-sm:col-span-3 max-sm:justify-start"
        />

        <div class="flex items-center justify-end gap-2.5 max-sm:col-span-2 max-sm:flex-wrap max-sm:justify-start max-sm:gap-2 max-sm:self-center max-sm:empty:hidden">
          <!-- The phone's status chip (D52): its word is the Challenge Timer's spoken state, so it is not said twice. -->
          <span
            v-if="chip"
            data-status-chip
            :data-tone="chip.tone"
            aria-hidden="true"
            class="inline-flex h-8 flex-none items-center gap-1.5 rounded-pill px-3 font-body text-[14px] leading-none font-[800] whitespace-nowrap sm:hidden minimal:inline-flex minimal:font-semibold sm:minimal:order-last"
            :class="STATE_TONES[chip.tone]"
          >
            <UiIcon
              :name="chip.icon"
              fill
              style="font-size: 18px"
            />{{ $t(chip.word) }}
          </span>
          <UiLifePill
            v-if="lives"
            v-bind="lives"
            class="max-sm:hidden"
          />
          <span
            v-if="trackLosses || inRun"
            class="flex flex-none flex-col items-end gap-[3px]"
          >
            <span
              data-losses-pill
              class="flex h-10 flex-none items-center gap-1.5 rounded-[20px] bg-danger-surface pr-3.5 pl-2.5 font-display text-[18px] leading-none whitespace-nowrap text-danger-text [box-shadow:inset_0_0_0_2px_var(--color-danger)] max-sm:h-8 max-sm:rounded-pill max-sm:px-3 max-sm:font-body max-sm:text-[14px] max-sm:font-[800] minimal:[box-shadow:inset_0_0_0_1px_var(--color-danger)]"
            >
              <UiIcon
                name="heart_broken"
                fill
                style="font-size: 20px"
              />
              <!-- The window clips the roll of a Loss the poll brought (R23). -->
              <span class="inline-flex h-5 items-center overflow-hidden"><span data-losses class="inline-block">{{ losses }}</span></span>
              <!-- The space keeps "31 losses" one phrase in the text; the flex box draws none. -->
              {{ " " }}
              <span class="font-body text-[13px] font-[800] max-sm:text-[14px]">{{ t("ui.lossCounter.word", {}, losses) }}</span>
            </span>
            <!-- A Gauntlet's total under the Run's (frame 25h); a phone has it on the totals' line -->
            <span
              v-if="inRun"
              data-losses-total
              class="font-body text-[12.5px] leading-none [font-weight:var(--font-weight-strong)] whitespace-nowrap text-text-muted max-sm:hidden"
            >{{ t("workspace.row.lossesTotal", { count: challenge.losses }) }}</span>
          </span>
          <!-- The well clips its count, so the sticker of the Overshoot (#621, 07a) sits beside it, on the frame the two share. -->
          <span
            v-if="hasCounter"
            class="relative flex flex-none"
          >
            <span
              data-counter
              class="relative box-border flex h-10 min-w-[104px] flex-none items-center justify-center gap-[5px] overflow-hidden rounded-[20px] px-3.5 font-display text-[18px] leading-none whitespace-nowrap max-sm:h-8 max-sm:min-w-0 max-sm:rounded-pill max-sm:px-3 max-sm:text-[16px]"
              :class="over > 0
                ? 'bg-complete text-on-accent shadow-[0_4px_0_-1px_var(--color-complete-lip)] minimal:shadow-[inset_0_0_0_1px_var(--color-complete-lip)]'
                : full
                  ? 'bg-won text-on-accent shadow-[0_4px_0_-1px_var(--color-won-lip)] minimal:shadow-[inset_0_0_0_1px_var(--color-won-lip)]'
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
          <!-- The phone's Note button (D53): 44px, it opens the note inside the row. -->
          <UiNotePill
            v-if="challenge.note"
            ref="noteButton"
            class="sm:hidden"
            data-note-phone
            :label="$t('shared.list.note', { note: challenge.note })"
            :word="$t('shared.list.noteWord')"
            :open="noteOpen"
            :controls="noteId"
            @toggle="toggleNote"
          />
        </div>

        <div class="flex flex-col items-end justify-end gap-[3px] max-sm:self-center">
          <UiTotalTimer
            variant="row"
            :timer="timer"
            :state="rowLook.timer"
            :label="controlName(t, t('shared.list.challengeTimer'), challenge.game)"
          />
          <UiTimeTotal v-if="inRun" :time="totalTime" />
        </div>

        <!-- The phone's open Note (6a-09b-phone): under the chips, the row's full width, with its 44px close. -->
        <div
          v-if="challenge.note && noteOpen"
          :id="noteId"
          ref="notePanel"
          role="note"
          data-note-inline
          class="col-span-3 flex items-center gap-2 rounded-[22px] bg-surface-raised py-2 pr-1.5 pl-4 text-text shadow-[0_0_0_3px_var(--color-keyline),0_5px_0_0_var(--color-keyline)] sm:hidden minimal:shadow-[0_0_0_1px_var(--color-border)]"
        >
          <span class="min-w-0 flex-1 py-1.5 font-body text-[15px] leading-normal [font-weight:var(--font-weight-strong)] [text-wrap:pretty] [overflow-wrap:anywhere] whitespace-pre-line">{{ challenge.note }}</span>
          <UiIconButton
            class="size-11! flex-none"
            icon="close"
            variant="ghost"
            size="sm"
            :label="$t('shared.list.closeNote')"
            @click="closeNote(true)"
          />
        </div>

        <!-- A09: the Won row's ★ sticker on the Face's corner, wobbling while Won. -->
        <span
          v-if="rowLook.state === 'won' && kawaii"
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
