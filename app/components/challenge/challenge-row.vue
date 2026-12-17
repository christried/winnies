<script setup lang="ts">
import type { FaceMood } from "#shared/utils/mood";
import type { WinnieState } from "#shared/utils/winnie-state";
import type { ShownChallenge } from "~/utils/challenge-row";
import type { FatigueStage } from "~/utils/motion/types";
import type { GroupPlace } from "~/utils/reorder";
import { runTimer } from "#shared/utils/gauntlet";
import { faceMood, FATIGUE_STAGES } from "#shared/utils/mood";
import { elapsedSeconds, formatDuration, hasStarted } from "#shared/utils/timer";
import { challengeRowLook, controlName } from "~/utils/challenge-row";
import { PICKED_UP, PICKED_UP_KEYS } from "~/utils/reorder";

// The Challenge row (#416): the handoff's `challenge-row` (03-components.md), drawn on the prototype's grid
// (WinniesWorkspace.dc.html, which wins over the reference CSS): grip · Face · game and Variant · Counter ·
// Challenge Timer · play toggle · Win toggle · menu. Presentational: props in, emits out, no store, so its component tests need
// no Nuxt app; `WorkspaceChallengeRow` is its container.
//
// On a phone (#673, frame 04-phone, 03-components.md December 2026 `challenge-row`) the row has up to three lines, its
// parts always in the same places: (1) the grip (30 × 44, always in sight), the Face at 44px, the game and the Variant
// (each one line, cut), the Note button and the menu; (2) the play bar: the Challenge Timer on the left and, on
// the right where the thumb is, the Loss button, start or pause and Win (48px each); (3) only with a Counter, the
// Counter, centred. The parts keep the desktop's order in the page, so the keyboard's order is the same; the grid places
// them, with the text's boxes as `contents` below 640px.
//
// Every state has a colour, a shape or icon, and a word (07-accessibility.md, "Non-colour cues"; `challengeRowLook`):
// running is the pink surface with its ring and glow, Won the Matcha surface with the ★ sticker, Pinned the tape. No
// state has a pill (#499): the Challenge Timer's spoken state says running and won, the play and Win toggles' names
// say them too, and a visually hidden "Pinned" after the game says the pin, which the tape and the menu's "Unpin" only
// show. Every control carries the game in its accessible name (#326).
//
// Long content (#427, frame 12): the game and the Variant each stay on one line and are cut with an ellipsis
// (`UiClippedText`), which brings R2's tooltip with the whole text, only while it is cut. The grid's columns for
// the Counter and the Challenge Timer are `auto` and 112px and neither shrinks: only the text's `minmax(0, 1fr)` does.
//
// The slots carry what has a ticket of its own and reads the store: `losses` (#619), `counter` (#417), `menu` (#418)
// and `editor` (#419): the edit card, which takes the place of the whole row while it is open, grip and toggles
// included, and draws the row's Face from the slot's `mood`. A click on the game asks for the card (`edit`); the
// keyboard has the menu's Edit.
//
// A mouse drags the row from anywhere on it but its controls (#663): the row shows the open hand there and says that a
// pointer went down on it (`press`), and the list (`useReorder`) drags it once the press moves. The Loss counter and the
// Counter, the Note button and the menu sit in boxes marked `data-no-drag`, which keep the arrow (`cursors.css`): the
// Counter's well, which is no button, and what the menu and the Note open inside the row never drag. The game drags too
// and keeps its click, which opens the edit card: it shows the clay pencil and a tooltip "Click to edit" on hover, under
// the whole game when it is cut (#665, `UiClippedText`'s `hint`).
//
// The hover pose (lift and tilt) holds while the row's menu is open, whatever the pointer does (#501): the pointer that
// moves into the menu leaves the row, and the row that came back to rest would move the menu's anchor under it.
// The hover that brings the pose is the outer box's (`group/pose`), which neither lifts nor tilts: a pointer just inside
// the row's bottom edge, which the lift would leave behind, keeps it, so the row never shakes under a still pointer
// (spec #791).
//
// Motion: the running ring's breathe (A06) and the sticker's wobble (A09) are loops (`v-loop`); the Face plays its own
// change of Mood; the Fatigue beat (T07) is the row's, on the surface clock's beat. C01 is the container's (`playWon` on
// the exposed `mid` and `faceEl`); the travel to a new Group (R16, R17, R18) is the list's (#420), which finds the row's
// parts by their data attributes (`data-mid`, `data-sticker`, `data-tape`).
//
// Picked up with the keyboard (#422, 6a frame 10a), the row wears the Lilac focus ring and the chip that says where it
// stands in its Group and which keys move it; the list pops the chip (`data-pick-chip`) and hears the grip's keys.
//
// Players (#683, frames 30c and 30e): the `players` slot holds the chips of who plays the Challenge, just before the
// Losses or the Counter on a desktop, and on a line of their own between the game and the play bar on a phone, which
// moves the play bar and the Counter one line down; a row without chips has no such line. While a carried chip would
// land on the row (`dropTarget`) a dashed outline in the focus colour stands 5px outside it.
//
// A Gauntlet's row (spec #698, #735, frame 25d) reads the current Run first: its Challenge Timer and the Loss counter show
// the Run's time and Losses, each with its total across all Runs small and muted under it, in a timer column of 128px;
// the Face reads the Run's time too, so it is Ready again after a Reset. With Lives Per Challenge the row's own Lives
// (`UiLifePill`) come before the Losses. On a phone the totals and the Lives pill take a line of their own between the
// game and the play bar ("Total 3:12:44 · 9 losses").
//
// In order (#739, frame 25e, 03-components.md Part 10): the Challenge Up now wears the "Up now" sticker where the Pinned
// tape sits (nothing is Pinned In order), and a visually hidden "Up now" after its game says it. Every other Open row is
// locked behind it (`lockedBy`): the sunken lock takes Start's place (a running timer still pauses), Won is off, the
// Face sits at 62 % and the game takes the muted colour, where the hand-off fades the text to 62 %, so it keeps its
// contrast (docs/design-deviations.md); the container turns off its Losses and Counter. Its game still opens the edit card and
// its menu stays. Once the Run is played the order is locked (`orderLocked`): the grip is the lock, and nothing drags.
//
// A Given up Winnie's row stands still (spec #165, frame 23c): drawn at full colour, its grip and its play and Win toggles
// are off and nothing drags it, and its game opens no edit card. Its Note still opens: the run stands still, but it is
// still read. The slots' controls are the container's to turn off; the menu still opens, with its items off. Each off
// control shows the not-allowed cursor, the row the arrow (#726): the add row's line says why.
//
// In Minimal (spec #653, frames 26b and 26c, the kit's `row`) no Face is rendered: the state mark (`UiStateMark`) takes its
// slot at 24px, a timer while Running and a check while Won, else empty. No glow round the running ring and no ★ sticker;
// a Running row is its 2px ring, a Won row its 1px line, the Pinned tape an upright Lilac tab with a pin, and the row's
// corners are Minimal's.
//
// A Suggestion's preview (spec #849 story 36, #860): the row the Suggestion would become, with its game, its Variant and
// its Counter in the slot, and nothing else: no grip, no Challenge Timer, no play or Win toggle and no menu, and the
// game opens no edit card. Its columns end after the Counter's.
/** A row's own Lives, with Lives Per Challenge (`UiLifePill`). */
interface RowLives {
  /** The Lives each Challenge has in a Run */
  lives: number;
  /** This Challenge's Lives not yet lost in the Run */
  left: number;
}

const props = withDefaults(defineProps<{
  /** The Challenge the row shows */
  challenge: ShownChallenge;
  /** Where its Winnie stands: every Face is Party while the Winnie is Complete */
  winnieState: WinnieState;
  /** A request about the Challenge Timer is in flight: the play toggle turns its spinner and ignores presses */
  busy?: boolean;
  /** The row is picked up to be reordered: its grip stays in view and shows the closed hand */
  dragging?: boolean;
  /** The row is picked up with the keyboard, and where it stands in its Group: the ring and the chip show */
  pickedUp?: GroupPlace | null;
  /** The id of the element that says how the keyboard reorders, for the grip */
  gripDescription?: string;
  /**
   * The toggles and the Counter are the row's only controls (the Landing's example run, #463): no grip, and the game
   * opens no edit card. The grip's column stays, empty.
   */
  togglesOnly?: boolean;
  /** A carried Player's chip would land on the row: the dashed outline shows (#683) */
  dropTarget?: boolean;
  /** A Gauntlet's row (spec #698): the Run's time with the totals under it, and the totals' line on a phone */
  inRun?: boolean;
  /** The row's own Lives, with Lives Per Challenge: the Lives of a Run and the ones left; none for Shared */
  lives?: RowLives;
  /** In order (#739): the Challenge is Up now, the only Open one that plays */
  upNow?: boolean;
  /** In order (#739): the game of the Challenge Up now, when this Open one is locked behind it */
  lockedBy?: string;
  /** In order (#739): the Run has been played, so the order is locked until the Reset */
  orderLocked?: boolean;
  /** A Suggestion's preview (#860): game, Variant and Counter only, no time and no control of its own */
  preview?: boolean;
}>(), {
  busy: false,
  dragging: false,
  pickedUp: null,
  gripDescription: undefined,
  togglesOnly: false,
  dropTarget: false,
  inRun: false,
  lives: undefined,
  upNow: false,
  lockedBy: undefined,
  orderLocked: false,
  preview: false,
});

const emit = defineEmits<{
  /** Start (`true`) or pause (`false`) the Challenge Timer, asked for by the play toggle */
  play: [next: boolean];
  /** Mark the Challenge Won (`true`) or undo it (`false`), asked for by the Win toggle */
  win: [next: boolean];
  /** A pointer took hold of the grip: the list starts the drag (`ChallengeRows`) */
  grab: [event: PointerEvent];
  /** A pointer went down on the row, not on its grip: the list drags the row once it moves, unless it is on a control (#663) */
  press: [event: PointerEvent];
  /** Open the edit card, asked for by a click on the game */
  edit: [];
}>();

const slots = defineSlots<{
  /** The chips of the Players on the Challenge (#683): before the Losses and the Counter, a line of its own on a phone */
  players?: () => unknown;
  /** The Loss counter, on a Winnie that tracks Losses (#619): before the Counter, as frame 06a draws it */
  losses?: () => unknown;
  /** The Counter, for a Challenge with a Target */
  counter?: () => unknown;
  /** The overflow menu, whose trigger is named "More options for {game}" */
  menu?: () => unknown;
  /** The open edit card, in place of the whole row */
  editor?: (props: {
    /** The row's Face, which the card draws */
    mood: FaceMood;
  }) => unknown;
  /** The change highlight of a change from another device (#671), laid over the row: its gold ring and its chip */
  highlight?: () => unknown;
}>();

const { t } = useI18n();
const look = useLook();
/** Kawaii draws the Face, the running glow and the ★ sticker; Minimal the state mark alone. */
const kawaii = computed(() => look.value === "kawaii");
const vLoop = useLoopDirective();
const m = useWinniesMotion();
const clock = useSurfaceClock();

const mid = useTemplateRef<HTMLElement>("mid");
/** What the Face exposes (`ui/face.vue`). */
interface FaceHandle {
  /** The disc */
  el: HTMLElement | null;
}
const face = useTemplateRef<FaceHandle>("face");
const sticker = useTemplateRef<HTMLElement>("sticker");

/** The Challenge Timer the row shows: a Gauntlet's in the current Run, else the timer itself. */
const timer = computed(() => props.inRun
  ? runTimer(props.challenge, props.challenge.runStartSeconds)
  : props.challenge);
const rowLook = computed(() => challengeRowLook({
  ...props.challenge,
  ...timer.value,
}));
/** A Gauntlet's total time across all Runs, as the row writes it under the Run's ("3:12:44"); none for a Standard row. */
const totalTime = computed(() => props.inRun
  ? formatDuration(elapsedSeconds(props.challenge, clock.now.value))
  : "");

/** Each phone line the play bar and the Counter go below: the players' line (#683), then a Gauntlet's totals' line. */
const BAR_ROWS = ["max-sm:row-start-3", "max-sm:row-start-4", "max-sm:row-start-5"] as const;
const COUNTER_ROWS = ["max-sm:row-start-4", "max-sm:row-start-5", "max-sm:row-start-6"] as const;
const TOTALS_ROWS = ["max-sm:row-start-3", "max-sm:row-start-4"] as const;
/**
 * How many lines a phone row has between its game and its play bar. Read at each render: the slots are no reactive state.
 * @returns 0, 1 or 2
 */
function linesAbove(): 0 | 1 | 2 {
  return ((slots.players ? 1 : 0) + (props.inRun ? 1 : 0)) as 0 | 1 | 2;
}
/**
 * The play bar's line on a phone: the third, one lower for a line of chips (#683) and one for a Gauntlet's totals.
 * @returns its grid row class
 */
function barRow() {
  return BAR_ROWS[linesAbove()];
}
/**
 * The Counter's line on a phone: one below the play bar.
 * @returns its grid row class
 */
function counterRow() {
  return COUNTER_ROWS[linesAbove()];
}
const mood = computed(() => faceMood(props.challenge, { state: props.winnieState, now: clock.now.value }));
const game = computed(() => props.challenge.game);
/** A Given up Winnie's row stands still: its controls are off (spec #165). */
const still = computed(() => props.winnieState === "given-up");
/** Whether a click on the game opens the edit card: its pencil, its "Click to edit" and the click itself go together. */
const editable = computed(() => !props.togglesOnly && !props.preview && !still.value);
/** Whether the row drags: never on the Landing's example run, nor while its Winnie is Given up or its order is locked. */
const draggable = computed(() => !props.togglesOnly && !props.preview && !still.value && !props.orderLocked);
/** In order, locked behind the Challenge Up now (the kit's `row--locked`). */
const locked = computed(() => props.lockedBy !== undefined);

// The prototype's row surfaces (WinniesWorkspace.dc.html `rowVM`): the running row's 4px ring and deep lip, the Won
// row's flat Matcha lip, the raised surface otherwise.
const SURFACE_CLASSES = {
  open: "bg-surface shadow-raised",
  running: "bg-running-surface [box-shadow:0_0_0_var(--row-ring)_var(--color-running-ring),0_var(--lip-lg)_0_0_var(--color-running-lip),0_20px_30px_-12px_var(--color-drop)] minimal:[box-shadow:0_0_0_var(--row-ring)_var(--color-running-ring)]",
  won: "bg-won-surface [box-shadow:0_5px_0_-2px_var(--color-won-surface-lip)] minimal:[box-shadow:0_0_0_1px_var(--color-won-surface-lip)]",
} as const;

// The row's columns, the Face's narrower in Minimal: grip, Face, text, the slots, the Challenge Timer, play, Win and menu.
// A preview's end after the slots (#860).
const COLUMNS = "grid-cols-[22px_50px_minmax(0,1fr)_auto_var(--row-timer-w,112px)_50px_50px_42px] max-sm:grid-cols-[30px_44px_minmax(0,1fr)_auto_48px_48px] minimal:grid-cols-[22px_24px_minmax(0,1fr)_auto_var(--row-timer-w,112px)_50px_50px_42px] max-sm:minimal:grid-cols-[30px_24px_minmax(0,1fr)_auto_48px_48px]";
const PREVIEW_COLUMNS = "grid-cols-[22px_50px_minmax(0,1fr)_auto] max-sm:grid-cols-[30px_44px_minmax(0,1fr)_auto_48px_48px] minimal:grid-cols-[22px_24px_minmax(0,1fr)_auto] max-sm:minimal:grid-cols-[30px_24px_minmax(0,1fr)_auto_48px_48px]";

// T07: on every beat of the surface clock a running Face beats at its Fatigue stage, a minute's or an hour's beat with
// `minuteOnly`, as the prototype's `runTick` does. `useBeat` hears nothing in a hidden tab (#429).
useBeat((beat) => {
  if (rowLook.value.state !== "running")
    return;
  const stage = (FATIGUE_STAGES as readonly string[]).indexOf(mood.value);
  if (stage < 0)
    return;
  m.beat(face.value?.el ?? null, stage as FatigueStage, beat !== "sec");
});

// R34: a Challenge Timer set back to zero (Reset timer, #418) hops every digit of its row, staggered; the Face plays its
// own jelly as its Mood turns Ready. Only a reset takes a started timer back to never started; in a Gauntlet, the Run's
// time, which a Reset takes back too.
watch(() => hasStarted(timer.value), async (started, before) => {
  if (started || !before)
    return;
  await nextTick();
  m.tick([
    ...mid.value?.querySelectorAll<HTMLElement>("[role=\"timer\"] [data-digits] [data-pos]") ?? [],
  ], "row", "min");
});

defineExpose({
  /** The row's middle layer: C01's jelly and R17's landing (`playWon`'s `mid`). */
  mid,
  /** The Face's element: C01's pop (`playWon`'s `face`). */
  faceEl: computed(() => face.value?.el ?? null),
  /** The ★ sticker, only while Won. */
  sticker,
});
</script>

<template>
  <div
    :data-state="rowLook.state"
    class="group/pose relative"
  >
    <div
      ref="mid"
      data-mid
      class="origin-bottom"
    >
      <slot
        v-if="slots.editor"
        name="editor"
        :mood="mood"
      />
      <div
        v-else
        class="group/row relative grid h-(--row-h) items-center gap-3.5 rounded-(--row-radius) pr-3.5 pl-2.5 [transition:translate_var(--dur-hover)_var(--ease-hover),rotate_var(--dur-hover)_var(--ease-hover)] group-[.is-hover]/pose:[translate:0_var(--hover-lift)] group-[.is-hover]/pose:[rotate:var(--tilt-hover)] max-sm:h-auto max-sm:gap-x-2 max-sm:gap-y-0 max-sm:rounded-[30px] max-sm:pt-2.5 max-sm:pr-2.5 max-sm:pb-3 max-sm:pl-1.5 max-sm:[--btn-h-sm:44px] max-sm:[--icon-btn-sm:44px] max-sm:[--icon-btn:48px] max-sm:[--toggle-size:48px] max-sm:minimal:rounded-[14px] [@media(hover:hover)]:group-hover/pose:[translate:0_var(--hover-lift)] [@media(hover:hover)]:group-hover/pose:[rotate:var(--tilt-hover)] [@media(hover:hover)]:has-[[aria-haspopup=menu][aria-expanded=true]]:[translate:0_var(--hover-lift)] [@media(hover:hover)]:has-[[aria-haspopup=menu][aria-expanded=true]]:[rotate:var(--tilt-hover)]"
        :class="[
          preview ? PREVIEW_COLUMNS : COLUMNS,
          SURFACE_CLASSES[rowLook.state],
          draggable ? 'cursor-grab' : undefined,
          dragging && 'select-none',
          inRun && '[--row-timer-w:128px]',
        ]"
        @pointerdown="draggable && emit('press', $event)"
      >
        <!-- A06: the running row's glow breathes. The 26px blur and the 6px spread are the prototype's literals; the ring
             sits 2px out, a third of the prototype's 6px (#500), and its corners follow the row's. At rest, in reduced
             motion and in the server's render it is the static ring at half opacity. -->
        <span
          v-if="rowLook.state === 'running' && kawaii"
          v-loop="'ring'"
          data-ring
          aria-hidden="true"
          class="pointer-events-none absolute -inset-0.5 rounded-[calc(var(--row-radius)_+_2px)] opacity-50 [box-shadow:0_0_0_var(--border-ring)_var(--color-running-ring),0_0_26px_6px_var(--color-accent)]"
        />
        <!-- The Pinned row's Lilac tape across the top-left corner (the prototype's 92 × 24, −10°), with the word
             "Pinned" on it (#500). The word only shows: the visually hidden "Pinned" after the game says it. -->
        <span
          v-if="rowLook.tape"
          data-tape
          aria-hidden="true"
          class="pointer-events-none absolute -top-2.5 -left-3 z-1 flex h-6 w-[92px] [transform:rotate(-10deg)] items-center justify-center font-body text-[12px]/[1] font-[800] tracking-[.04em] text-tape-ink opacity-92 shadow-[0_2px_4px_rgba(0,0,0,.1)] select-none [background:repeating-linear-gradient(90deg,var(--color-tape)_0_10px,var(--color-tape-stripe)_10px_20px)] minimal:left-[18px] minimal:h-5 minimal:w-auto minimal:[transform:none] minimal:gap-[3px] minimal:rounded-[6px] minimal:pr-2 minimal:pl-[5px] minimal:text-[11.5px] minimal:font-semibold minimal:tracking-normal minimal:opacity-100 minimal:shadow-[inset_0_0_0_1px_var(--color-pinned-lip)] minimal:[background:var(--color-pinned)]"
        ><UiIcon
          v-if="!kawaii"
          name="push_pin"
          fill
          :weight="600"
          style="font-size: 14px"
        />{{ t("workspace.row.pinned") }}</span>
        <!-- In order's "Up now" sticker (the kit's `tag-up`): the accent pill at −4° where the tape sits. Its arrow is
             `arrow_upward` turned round: the app ships no `arrow_downward` (docs/design-deviations.md). -->
        <span
          v-if="upNow"
          data-up-now
          aria-hidden="true"
          class="pointer-events-none absolute -top-3 left-[18px] z-2 inline-flex h-6 [transform:rotate(-4deg)] items-center gap-1 rounded-pill bg-accent pr-2.5 pl-[7px] font-body text-[12px]/[1] font-[800] whitespace-nowrap text-on-accent shadow-[0_3px_0_-1px_var(--color-accent-lip)] select-none"
        >
          <UiIcon
            name="arrow_upward"
            fill
            :weight="600"
            class="rotate-180"
            style="font-size: 15px"
          />{{ t("workspace.row.upNow") }}
        </span>

        <!-- The grip (#421): out of sight until the row is hovered or holds the focus, in view while it is dragged and
             always where nothing can hover, and always on a phone (#673). It is a Tab stop: the keyboard picks the row
             up with it (#422). -->
        <span v-if="togglesOnly || preview" aria-hidden="true" />
        <UiDragHandle
          v-else
          :label="controlName(t, orderLocked ? t('workspace.row.orderLocked') : t('workspace.row.drag'), game)"
          :locked="orderLocked"
          :held="dragging && !pickedUp"
          :picked="!!pickedUp"
          :describedby="gripDescription"
          :disabled="still"
          class="group-focus-within/row:opacity-100 group-[.is-hover]/row:opacity-100 max-sm:row-span-2 max-sm:row-start-1 max-sm:-me-1 max-sm:h-11 max-sm:w-[30px] max-sm:opacity-100 [@media(hover:hover)]:group-hover/row:opacity-100 [@media(hover:none)]:opacity-100"
          :class="dragging ? 'opacity-100' : 'opacity-0'"
          @grab="emit('grab', $event)"
        />

        <!-- At 44px on a phone: the Face's own 50px drawing, zoomed, keeps its lip and shine in proportion. -->
        <UiFace
          v-if="kawaii"
          ref="face"
          :mood="mood"
          class="max-sm:col-start-2 max-sm:row-span-2 max-sm:row-start-1 max-sm:[zoom:0.88]"
          :class="locked && 'opacity-62'"
        />
        <UiStateMark
          v-else
          :state="rowLook.state === 'open' ? undefined : rowLook.state"
          class="max-sm:col-start-2 max-sm:row-span-2 max-sm:row-start-1"
        />

        <div class="flex min-w-0 flex-col gap-0.5 max-sm:contents">
          <div class="flex min-w-0 items-center gap-2 max-sm:contents">
            <UiClippedText
              :text="challenge.game"
              :hint="editable ? t('workspace.row.clickToEdit') : undefined"
              data-name
              class="font-display text-[19px]/[1.45] max-sm:col-start-3 max-sm:row-start-1 max-sm:self-end max-sm:text-[17px]/[1.35]"
              :class="[
                challenge.note ? 'max-sm:col-end-5' : 'max-sm:col-end-6',
                challenge.spec ? undefined : 'max-sm:row-span-2 max-sm:self-center',
                locked && 'text-text-muted',
              ]"
              @click="editable && emit('edit')"
            />
            <!-- No pill (#499): the pin's word, for a screen reader only; the tape shows it. -->
            <span
              v-if="challenge.pinned"
              data-pinned
              class="sr-only"
            >{{ t("workspace.row.pinned") }}</span>
            <span
              v-if="upNow"
              class="sr-only"
            >{{ t("workspace.row.upNow") }}</span>
            <!-- The Note (#581, frame 09a): the button right after the game previews it on a resting mouse, a click pins it. -->
            <span
              v-if="challenge.note"
              data-no-drag
              class="flex max-sm:col-start-5 max-sm:row-span-2 max-sm:row-start-1 max-sm:justify-center"
            >
              <UiNoteButton
                :note="challenge.note"
                :label="t('workspace.row.note', { note: challenge.note })"
              />
            </span>
          </div>
          <UiClippedText
            v-if="challenge.spec"
            :text="challenge.spec"
            :class="challenge.note ? 'max-sm:col-end-5' : 'max-sm:col-end-6'"
            data-spec
            class="font-body text-[14px]/[1.3] font-[500] text-text-muted max-sm:col-start-3 max-sm:row-start-2 max-sm:mt-px max-sm:self-start max-sm:text-[13.5px] max-sm:font-[600]"
          />
        </div>

        <div
          data-no-drag
          class="flex items-center justify-end gap-2 max-sm:contents"
        >
          <span
            v-if="slots.players"
            data-no-drag
            data-row-players
            class="flex min-w-0 max-sm:col-span-full max-sm:row-start-3 max-sm:mt-2 max-sm:justify-center"
          >
            <slot name="players" />
          </span>
          <UiLifePill
            v-if="lives"
            v-bind="lives"
            class="max-sm:hidden"
          />
          <span
            v-if="slots.losses"
            data-no-drag
            data-row-losses
            class="flex max-sm:col-start-4 max-sm:mt-2"
            :class="barRow()"
          >
            <slot name="losses" />
          </span>
          <span
            v-if="slots.counter"
            data-no-drag
            data-row-counter
            class="flex max-sm:col-span-full max-sm:mt-2 max-sm:justify-center"
            :class="counterRow()"
          >
            <slot name="counter" />
          </span>
        </div>

        <!-- A Gauntlet's totals on a phone (frame 25d-phone): a line of their own, with the row's Lives pill. -->
        <div
          v-if="inRun"
          data-row-totals
          class="hidden items-center gap-2.5 max-sm:col-span-full max-sm:mt-2 max-sm:flex max-sm:pl-9"
          :class="TOTALS_ROWS[slots.players ? 1 : 0]"
        >
          <UiLifePill v-if="lives" v-bind="lives" />
          <span class="font-body text-[12.5px] leading-none [font-weight:var(--font-weight-strong)] text-text-muted">
            {{ t("workspace.row.totals", { time: totalTime, count: challenge.losses }, challenge.losses) }}
          </span>
        </div>

        <div
          v-if="!preview"
          class="flex justify-end max-sm:col-start-2 max-sm:col-end-4 max-sm:mt-2 max-sm:justify-start"
          :class="barRow()"
        >
          <span class="flex flex-col items-end gap-[3px]">
            <UiTotalTimer
              variant="row"
              :timer="timer"
              :state="rowLook.timer"
              :label="controlName(t, t('ui.timer.challenge'), game)"
            />
            <!-- A Gauntlet's total under the Run's time; a phone has it on the totals' line -->
            <UiTimeTotal v-if="inRun" :time="totalTime" />
          </span>
        </div>

        <UiPlayToggle
          v-if="!preview"
          :running="rowLook.state === 'running'"
          :won="rowLook.state === 'won'"
          :busy="busy"
          :disabled="still"
          :subject="game"
          :locked-by="lockedBy"
          class="justify-self-center max-sm:col-start-5 max-sm:mt-2"
          :class="[barRow(), still && 'cursor-not-allowed']"
          @toggle="emit('play', $event)"
        />
        <UiWinToggle
          v-if="!preview"
          :won="rowLook.state === 'won'"
          :disabled="still || locked"
          :subject="game"
          :counter="challenge.target > 0"
          class="justify-self-center max-sm:col-start-6 max-sm:mt-2"
          :class="[barRow(), still && 'cursor-not-allowed']"
          @toggle="emit('win', $event)"
        />
        <div
          v-if="!preview"
          data-no-drag
          class="flex justify-center max-sm:col-start-6 max-sm:row-span-2 max-sm:row-start-1"
        >
          <slot name="menu" />
        </div>

        <!-- Picked up with the keyboard (6a, WorkspaceP6.dc.html): the 4px Lilac ring 7px out with the lifted row's
             shadow, and the chip over the grip with the place in the Group and the keys. The chip's ink is the
             prototype's literal, white on the light Lilac and cocoa on the dark one. Below `sm` the chip on one line is
             wider than the row: it stops 8px short of the row's edge and its keys go to a second line (#430). -->
        <template v-if="pickedUp">
          <span
            data-pick-ring
            aria-hidden="true"
            class="pointer-events-none absolute -inset-[7px] rounded-[44px] [box-shadow:0_0_0_4px_var(--color-focus),0_22px_34px_-14px_var(--color-drop)]"
          />
          <span
            data-pick-chip
            aria-hidden="true"
            class="absolute -top-[17px] left-10 z-3 flex h-[30px] items-center gap-1.5 rounded-[15px] bg-focus pr-[13px] pl-[9px] font-body text-[13px]/[1] font-[800] whitespace-nowrap text-(--p-white) shadow-[0_3px_0_-1px_rgba(0,0,0,.25)] max-sm:h-auto max-sm:max-w-[calc(100%-48px)] max-sm:flex-wrap max-sm:py-2 dark:text-(--p-cocoa-900)"
          >
            <UiIcon
              name="pan_tool"
              size="sm"
              fill
            />{{ t(PICKED_UP) }} - {{ pickedUp.position }} / {{ pickedUp.count }}<span class="font-[700] opacity-85">- {{ t(PICKED_UP_KEYS) }}</span>
          </span>
        </template>

        <!-- A09: the Won row's ★ sticker on the Face's corner, wobbling while Won. -->
        <span
          v-if="rowLook.state === 'won' && kawaii"
          ref="sticker"
          v-loop="'stick'"
          data-sticker
          aria-hidden="true"
          class="pointer-events-none absolute -top-3 left-[62px] flex size-[30px] [transform:rotate(12deg)] items-center justify-center rounded-round border-3 border-solid [border-color:var(--p-white)] bg-complete font-body text-[16px] font-[800] text-(--p-pink-700) [box-shadow:var(--shadow-sticker)] max-sm:left-[54px]"
        >★</span>

        <!-- A carried Player's chip would land here (#683, frame 30e): the dashed focus-colour outline 5px out. -->
        <span
          v-if="dropTarget"
          data-drop-outline
          aria-hidden="true"
          class="pointer-events-none absolute -inset-[5px] rounded-[calc(var(--row-radius)_+_5px)] border-3 border-dashed border-focus max-sm:rounded-[35px]"
        />

        <slot name="highlight" />
      </div>
    </div>
  </div>
</template>
