<script setup lang="ts">
import type { TimerStatus } from "~~/shared/utils/timer";
import type { TimerState, TimerVariant } from "~/utils/total-timer";
import { elapsedSeconds } from "~~/shared/utils/timer";
import { changedTimerSlots, formatTimerText, TIMER_GLOSS_BAND_WIDTH, timerSlots, timerSpokenValue, timerTickBeat, timerTickKind } from "~/utils/total-timer";

// The one timer of every surface (#320): a time in fixed character slots, in a pill well (Workspace, Overlay) or bare
// (a Challenge Timer's row). Every running second only the slots whose digit changed hop, and the engine's `m.tick`
// does all of the moving (T01-T06): this component calls it and animates nothing itself. Its props carry behaviour and
// it never fetches. The look is the handoff's `total-timer` and its prototypes' `data-well`.
//
// A Workspace timer can carry a line under its digits in its own well (the `under` slot): a Gauntlet's card (frame 33a,
// #801, the kit's `well--g`) shows the Run's time as the big clock and the Total Timer small under it. The well is then a
// column, and the timer's role and name sit on the digits, so the line under them can be a timer of its own.
const props = withDefaults(defineProps<{
  /** Where it sits: the Winnie's Total Timer (66px), the Overlay's (68px) or a Challenge Timer in a row (22px) */
  variant?: TimerVariant;
  /** What to count: the value is `elapsedSeconds(timer, clock.now)`, the app's one definition of elapsed time */
  timer: TimerStatus;
  /** Its ink and, in the Overlay, its disc: `complete` is a Winnie's, and a Won Challenge's row is `complete` too */
  state: TimerState;
  /** The static accessible name; "Total Timer", or "Challenge Timer" for a row, which passes "Challenge Timer, {game}" */
  label?: string;
  /** A row inside the Overlay: it ticks as T06 instead of T02 */
  inOverlay?: boolean;
  /**
   * How the time is written: `total` as the variant's own, `challenge` as a Challenge Timer's (`00:00` until started,
   * then always H:MM:SS), as a Gauntlet's Run in the Workspace's well (frame 33a)
   */
  format?: "total" | "challenge";
}>(), {
  variant: "workspace",
  label: undefined,
  inOverlay: false,
  format: "total",
});

defineSlots<{
  /** A line under the digits, in the same well (a Workspace timer only) */
  under?: () => unknown;
}>();

// A directive cannot inject, so the component asks for it here.
const vLoop = useLoopDirective();
const clock = useSurfaceClock();
const m = useWinniesMotion();
const root = useTemplateRef<HTMLElement>("root");

const seconds = computed(() => elapsedSeconds(props.timer, clock.now.value));
const text = computed(() => formatTimerText(seconds.value, props.format === "challenge"
  ? "row"
  : props.variant, props.state === "notStarted"));
const charSlots = computed(() => timerSlots(text.value));
// The same string for the whole minute: it never reads the seconds.
const { t } = useI18n();
const spoken = computed(() => timerSpokenValue(t, seconds.value, props.state, props.variant));
const name = computed(() => props.label ?? t(props.variant === "row"
  ? "ui.timer.challenge"
  : "ui.timer.total"));
const slots = useSlots();
/**
 * Whether a line sits under the digits; then the role and the name are the digits', not the well's. Read in the render,
 * as slots are not reactive.
 * @returns true for a Workspace timer given the `under` slot
 */
const under = () => props.variant === "workspace" && Boolean(slots.under);
const named = computed(() => ({ "role": "timer", "aria-label": name.value }));

// The text the DOM shows. It follows `text` after Vue has patched, so a beat handler that runs in the same tick that
// moved the clock still compares against what is on screen; a mount starts from the first text, so it never ticks.
let drawn = text.value;
watch(text, (next) => {
  drawn = next;
}, { flush: "post" });

/**
 * A clock beat: hops the digits that changed, once Vue has drawn them. A change that came with no beat (a prop, a
 * component test's replay) moves the digits with no hop, and so does a hidden tab: the clock keeps running there, silently.
 */
async function onBeat() {
  const changed = changedTimerSlots(drawn, text.value);
  const beat = timerTickBeat(changed);
  if (!beat || props.state !== "running")
    return;
  await nextTick();
  const el = root.value;
  if (!el)
    return;
  const digits = [
    ...el.querySelectorAll<HTMLElement>("[data-digits] [data-pos]"),
  ]
    .filter(d => changed.includes(Number(d.dataset.pos)));
  // The well is the root, for the two Total Timers only; a row has none.
  m.tick(digits, timerTickKind(props.variant, props.inOverlay), beat, props.variant === "row"
    ? undefined
    : el);
}

// `useBeat` hears no beat in a hidden tab, so the digits there move without a hop.
useBeat(() => {
  void onBeat();
});

// By state, the ink of the digits; colours snap, so nothing here transitions. Given up's digits are Mist on the Overlay
// (frame 23e), and the summary's ink on the Workspace and the Shared View (23c, 23d).
const ink = computed(() => ({
  notStarted: "text-text-muted",
  paused: "text-text",
  running: "text-running-text",
  complete: "text-won-text",
  givenUp: props.variant === "overlay"
    ? "text-gone-text"
    : "text-text",
})[props.state]);

const discGlyph = computed(() => ({
  notStarted: "pause",
  paused: "pause",
  running: "timer",
  complete: "emoji_events",
  givenUp: "flag",
} as const)[props.state]);

const discTone = computed(() => ({
  notStarted: "bg-control text-text shadow-[0_4px_0_-1px_var(--color-control-lip)]",
  paused: "bg-control text-text shadow-[0_4px_0_-1px_var(--color-control-lip)]",
  // The disc is the Overlay's only: its accent is the Overlay's (#688), which a palette sets (#692).
  running: "bg-(--ov-accent) text-(--ov-accent-ink) shadow-[0_4px_0_-1px_var(--ov-accent-lip)]",
  complete: "bg-complete text-on-accent shadow-[0_4px_0_-1px_var(--color-complete-lip)]",
  // Given up's Mist with its ring, 3px at the Overlay's size (frame 23e), and no lip: it stands still (spec #165,
  // `phone-part5.md`)
  givenUp: "bg-gone-surface text-gone-text shadow-[inset_0_0_0_3px_var(--color-gone-border)]",
})[props.state]);

const frame = computed(() => ({
  workspace: "relative inline-flex h-(--timer-total-h) items-center rounded-pill bg-surface-sunken px-(--timer-total-pad-x) text-(length:--timer-total-size) shadow-well [--timer-gloss:rgb(255_255_255/.7)] dark:[--timer-gloss:rgb(255_255_255/.1)]",
  overlay: "relative box-border flex h-(--timer-overlay-h) items-center gap-3.5 rounded-pill bg-(--ov-well) pr-7.5 pl-5 text-(length:--timer-overlay-size) shadow-well [--timer-gloss:rgb(255_255_255/.75)] dark:[--timer-gloss:rgb(255_255_255/.1)]",
  row: "relative inline-flex items-center text-(length:--timer-row-size)",
})[props.variant]);

// Mochiy has no tabular figures, so every character sits in a fixed slot and nothing shifts as a digit changes.
// A row's slots are slightly tighter in the prototype (0.66em, 0.34em).
/**
 * The width class of a slot.
 *
 * @param sep a colon, not a digit
 * @returns the class, in em of the timer's own font size
 */
function slotWidth(sep: boolean) {
  return props.variant === "row"
    ? (sep
        ? "w-[0.34em]"
        : "w-[0.66em]")
    : (sep
        ? "w-(--timer-colon-w)"
        : "w-(--timer-digit-w)");
}
</script>

<template>
  <div
    ref="root"
    v-bind="under() ? {} : named"
    :data-variant="variant"
    :data-state="state"
    class="[font-family:var(--font-display)] leading-none [font-weight:var(--font-weight-display)] whitespace-nowrap [font-variant-numeric:var(--timer-numeric)]"
    :class="[frame, ink, under() && 'flex-col justify-center']"
  >
    <!-- A05, while a Total Timer runs. The band's own transform is the loop's first keyframe, so with no loop (reduced
         motion, the server's render) it rests outside the clip and no gloss shows. -->
    <span
      v-if="variant !== 'row' && state === 'running'"
      aria-hidden="true"
      class="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]"
    >
      <span
        v-loop="'shimmer'"
        class="absolute -top-[10%] -bottom-[10%] left-0"
        :style="{ width: `${TIMER_GLOSS_BAND_WIDTH[variant]}%` }"
        style="background: linear-gradient(100deg, transparent, var(--timer-gloss), transparent); transform: translateX(-150%) skewX(-18deg)"
      />
    </span>
    <span
      v-if="variant === 'overlay'"
      data-disc
      aria-hidden="true"
      class="relative flex h-[58px] w-[58px] flex-none items-center justify-center rounded-round"
      :class="discTone"
    >
      <UiIcon
        :name="discGlyph"
        size="xl"
        fill
        :weight="600"
        style="font-size: 34px"
      />
    </span>
    <!-- With a line under them (a Workspace timer), the digits and what a screen reader hears are a box of their own,
         named, and the line follows them in the well. -->
    <template v-if="under()">
      <span v-bind="named" class="relative inline-flex">
        <span
          data-digits
          aria-hidden="true"
          class="relative inline-flex"
        >
          <span
            v-for="slot in charSlots"
            :key="slot.pos"
            :data-pos="slot.pos"
            class="inline-block shrink-0 origin-[50%_100%] text-center"
            :class="[slotWidth(slot.sep), slot.sep && 'text-text-muted']"
          >{{ slot.char }}</span>
        </span>
        <span class="sr-only">{{ spoken }}</span>
      </span>
      <slot name="under" />
    </template>
    <template v-else>
      <span
        data-digits
        aria-hidden="true"
        class="relative"
        :class="variant === 'overlay'
          ? 'flex flex-1 justify-end'
          : 'inline-flex'"
      >
        <span
          v-for="slot in charSlots"
          :key="slot.pos"
          :data-pos="slot.pos"
          class="inline-block shrink-0 origin-[50%_100%] text-center"
          :class="[slotWidth(slot.sep), slot.sep && 'text-text-muted']"
        >{{ slot.char }}</span>
      </span>
      <span class="sr-only">{{ spoken }}</span>
    </template>
  </div>
</template>
