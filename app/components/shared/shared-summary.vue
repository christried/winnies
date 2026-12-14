<script setup lang="ts">
import type { ComponentPublicInstance } from "vue";
import type { WinniebertMood } from "#shared/utils/mood";
import type { TimerStatus } from "#shared/utils/timer";
import type { WinnieState } from "#shared/utils/winnie-state";
import type { GauntletLine } from "~/utils/lives";
import type { TimerState } from "~/utils/total-timer";
import { summarySigh } from "~/utils/give-up-moment";
import { progressLine } from "~/utils/progress-bar";

// The Shared View's summary (#435, frame 17b; SharedView.dc.html's `data-hero` section): the Winnie's name, the
// progress bar and line, and the Total Timer. No state pill and no "created" (#499): the Total Timer's spoken state says
// where the Winnie stands. No "Total Timer" label above the timer (#572): it keeps its accessible name. No Owner name
// (#184): the Workspace's summary (`WinnieSummary`) without its edit and its buttons. The name wraps, never cut (spec
// #432). Presentational: props in, nothing out. `celebrate()` plays the
// summary's part of the first Complete (C05, #440): the gold ring around the card, the Total Timer's digits waving, the
// progress flashing.
//
// Winniebert (#537, spec #518) sits where the Workspace's Winnie card has him, before the name, at 120px for this
// summary's smaller name, in the Mood the caller derives from the snapshot. He is the "Boop Winniebert" button: a Boop is
// the Viewer's own, nothing is sent or stored. No moment of the Shared View plays on him (C05 is the ring and the
// Total Timer's), so a Boop is never refused here. He and the name's column share one row at every width; the Total
// Timer wraps under them as before. With `boopable` false (the Landing's example run, a hidden and inert copy) he is
// no button.
//
// Below 640px (17b-phone; #672) the card is one column: Winniebert at 80px beside the name (28px, up to two lines,
// balanced), the progress bar and its line across the card's full width, then the Total Timer's well, full width,
// 84px tall with 50px digits. Nothing in it is wider than the phone.
//
// A Given up Winnie (spec #165, #723; frame 23d) shows the Given up pill, Mist with its flag and its word: on a desktop
// it leads the progress row, before the bar; on a phone it stands on its own line above the Total Timer's well. The
// Total Timer stands still and says Given up. The `highlight` slot holds the summary's change highlight, laid over the
// card: the ring with "Given up" or "Paused" when the Owner gives up or picks up again, and "Run 5" after a Reset.
//
// A Gauntlet's summary (spec #698, #737, frame 25h) is the Workspace card's: under the name the Gauntlet chip, the Run
// chip, which opens Runs read-only, and the Lives (`WinnieGauntletLine`); left of the Total Timer the "This Run" well
// (`WinnieRunWell`), a line under it on a phone. After a Reset's banner has gone, its sentence stays as a line under
// the progress (`reset-line`) until the next Run is played. A Standard Winnie's summary has none of it.
//
// In Minimal (spec #653, frames 26e and 26e-phone) Winniebert is not rendered: the card is the name, the progress and the
// Total Timer, at Minimal's corners, and the Winnie state's pill says where the Winnie stands, leading the progress row on
// a desktop and on its own line under it on a phone, as on the Workspace. With no Challenges there is no pill. The first
// Complete plays nothing here: the `done` card's rise is the whole moment.
const props = withDefaults(defineProps<{
  /** The Winnie's name */
  name: string;
  /** The Winnie state, from `winnieState` */
  state: WinnieState;
  /** The Total Timer */
  total: TimerStatus;
  /** Won Challenges */
  won: number;
  /** All Challenges */
  challengeCount: number;
  /** Winniebert's Mood, from `winniebertMood` on the snapshot */
  mood: WinniebertMood;
  /** False to draw Winniebert as no button */
  boopable?: boolean;
  /** A Gauntlet's Run and Lives, for the line under the name (spec #698); none for a Standard Winnie */
  gauntlet?: GauntletLine;
  /** A Gauntlet's Run by the Total Timer, for the "This Run" well; none for a Standard Winnie */
  run?: TimerStatus;
  /** The line a Reset leaves after its banner (frame 25h); none without one */
  resetLine?: string;
}>(), {
  boopable: true,
  gauntlet: undefined,
  run: undefined,
  resetLine: undefined,
});

const emit = defineEmits<{
  /** A Gauntlet's Run chip was pressed: Runs opens, read-only */
  runs: [];
}>();

defineSlots<{
  /** The summary's change highlight, laid over the card */
  highlight?: () => unknown;
}>();

/** Winniebert's width in px: the Workspace card's 180, scaled to this summary's name and progress rows. */
const WINNIEBERT_SIZE = 120;

const { t } = useI18n();
const m = useWinniesMotion();
const look = useLook();
/** Kawaii draws Winniebert; Minimal the state's pill in his place. */
const kawaii = computed(() => look.value === "kawaii");
const ring = useTemplateRef<HTMLElement>("ring");
/** Winniebert, in either of his forms (`UiWinniebertButton`, `UiWinniebert`): what the give-up moment plays on him. */
const winniebert = useTemplateRef<{
  /** The give-up moment's part of him. */
  sigh: (delay: number) => Promise<void> | undefined;
}>("winniebert");
// The progress bar's track and the Total Timer's well are their components' roots.
const progress = useTemplateRef<ComponentPublicInstance>("progress");
// The Given up pills: the desktop's, and the phone's, of which one shows.
const givenUpPill = useTemplateRef<ComponentPublicInstance>("givenUpPill");
const givenUpPhonePill = useTemplateRef<ComponentPublicInstance>("givenUpPhonePill");
const givenUpPills = () => [givenUpPill.value?.$el as HTMLElement | undefined, givenUpPhonePill.value?.$el as HTMLElement | undefined];
const timer = useTemplateRef<ComponentPublicInstance>("timer");

const line = computed(() => progressLine(t, props.won, props.challengeCount));
const timerState = computed<TimerState>(() => ({
  "not-started": "notStarted",
  "running": "running",
  "paused": "paused",
  "given-up": "givenUp",
  "complete": "complete",
} as const)[props.state]);
/** Minimal's state pill, for every state but Given up, whose pill is always there; none without Challenges. */
const statePill = computed(() => !kawaii.value && props.state !== "given-up" && props.challengeCount > 0);

/**
 * The summary's part of the first Complete (C05; SharedView.dc.html's `celebrate()`): the gold ring shows around the
 * card and fades, the Total Timer's digits wave, the progress flashes and the Total Timer's well jellies. Under reduced
 * motion it creates nothing: the ring stays hidden, the resting Complete is what shows.
 */
function celebrate() {
  m.highlight(ring.value);
  const well = timer.value?.$el as HTMLElement | undefined;
  m.wave(well?.querySelectorAll<HTMLElement>("[data-digits] [data-pos]") ?? [], 1.4);
  m.flash(progress.value?.$el as HTMLElement | undefined);
  m.jelly("cel", well, 0.6);
}

/**
 * The summary's part of the give-up moment (C07, spec #763): the Given up pill pops and Winniebert sighs, `delay` ms from
 * now. Called in the render that shows the Winnie Given up. Under reduced motion it creates nothing.
 * @param delay when the pill pops and Winniebert's breath starts, in ms from now
 */
function sigh(delay: number) {
  void summarySigh(m, {
    pills: givenUpPills(),
    winniebert: winniebert.value,
  }, delay);
}

defineExpose({
  /** Plays the summary's part of the first Complete (C05). */
  celebrate,
  sigh,
});
</script>

<template>
  <section
    data-hero
    :aria-label="$t('shared.summary.label')"
    class="relative z-3 flex flex-wrap items-center gap-x-8 gap-y-[22px] rounded-(--card-radius) bg-surface py-[26px] pr-[30px] pl-[34px] shadow-(--shadow-raised-shared) max-sm:flex-col max-sm:items-stretch max-sm:gap-4 max-sm:rounded-[30px] max-sm:px-[18px] max-sm:pt-[18px] max-sm:pb-[22px] max-sm:minimal:rounded-[16px]"
  >
    <!-- Complete's gold ring (C05): hidden at rest, shown and faded by `celebrate()`. -->
    <span
      ref="ring"
      data-complete-ring
      aria-hidden="true"
      class="pointer-events-none absolute -inset-3.5 rounded-[72px] opacity-0 [box-shadow:0_0_0_5px_var(--color-highlight-gold),0_0_32px_8px_var(--color-highlight-gold)]"
    />

    <slot name="highlight" />

    <!-- On a phone a grid: Winniebert and the name on the first row, the progress across the second. -->
    <div class="relative flex min-w-0 flex-[1_1_472px] items-center gap-x-8 max-sm:grid max-sm:flex-none max-sm:grid-cols-[80px_minmax(0,1fr)] max-sm:gap-x-3 max-sm:gap-y-4">
      <!-- 120px on a desktop, 80px on a phone. -->
      <div v-if="kawaii" class="flex flex-none max-sm:[zoom:0.667]">
        <UiWinniebertButton
          v-if="boopable"
          ref="winniebert"
          :mood="mood"
          :size="WINNIEBERT_SIZE"
        />
        <UiWinniebert
          v-else
          ref="winniebert"
          :mood="mood"
          :size="WINNIEBERT_SIZE"
        />
      </div>

      <div class="flex min-w-0 flex-1 flex-col gap-3 max-sm:contents">
        <h1
          data-title
          class="m-0 font-display text-[48px]/[1.25] [text-wrap:pretty] [overflow-wrap:anywhere] max-sm:text-[28px]/[1.18] max-sm:[text-wrap:balance] max-sm:minimal:col-span-2 max-sm:minimal:text-[26px]/[1.2]"
        >
          {{ name }}
        </h1>
        <WinnieGauntletLine
          v-if="gauntlet"
          v-bind="gauntlet"
          class="max-sm:col-span-2"
          @runs="emit('runs')"
        />
        <div class="flex flex-wrap items-center gap-3.5 max-sm:col-span-2 max-sm:flex-nowrap max-sm:gap-2.5">
          <!-- The desktop's Given up pill; the phone's stands above the Total Timer. -->
          <UiStatePill
            v-if="state === 'given-up'"
            ref="givenUpPill"
            variant="given-up"
            class="max-sm:hidden"
          />
          <UiStatePill
            v-else-if="statePill"
            :variant="state"
            class="max-sm:hidden"
          />
          <UiProgressBar
            ref="progress"
            class="max-w-[360px] min-w-40 flex-1 max-sm:max-w-none max-sm:min-w-0"
            :won="won"
            :total="challengeCount"
            :label="$t('shared.summary.progress')"
            :running="state === 'running'"
          />
          <span
            v-if="challengeCount > 0"
            data-progress-line
            class="font-display text-[20px] leading-[1.45] whitespace-nowrap max-sm:flex-none max-sm:font-body max-sm:text-[15px] max-sm:leading-none max-sm:font-[800]"
          >{{ line }}</span>
          <span v-else class="font-body text-lg font-bold text-text-muted max-sm:flex-none max-sm:text-[15px] max-sm:font-[800] max-sm:text-text">{{ line }}</span>
        </div>
        <!-- Minimal on a phone (frame 26e-phone): the state's pill on its own line under the progress line. -->
        <div v-if="statePill" class="flex max-sm:col-span-2 sm:hidden">
          <UiStatePill :variant="state" />
        </div>
        <span
          v-if="resetLine"
          data-reset-line
          class="inline-flex items-center gap-1.5 font-body text-sm leading-[1.35] [font-weight:var(--font-weight-strong)] text-text-muted max-sm:col-span-2"
        >
          <UiIcon
            name="restart_alt"
            fill
            :weight="600"
            class="flex-none text-[17px]! text-danger-text"
          />{{ resetLine }}
        </span>
      </div>
    </div>

    <!-- On a phone the well takes the card's width, 84px tall with 50px digits. -->
    <div class="relative ml-auto flex flex-none flex-col items-end gap-3 max-sm:ml-0 max-sm:items-stretch max-sm:[--timer-total-h:84px] max-sm:[--timer-total-size:50px]">
      <UiStatePill
        v-if="state === 'given-up'"
        ref="givenUpPhonePill"
        variant="given-up"
        class="self-start sm:hidden"
      />
      <div class="flex items-center gap-3.5 max-sm:flex-col max-sm:items-stretch max-sm:gap-2.5">
        <WinnieRunWell
          v-if="run"
          :run="run"
          :state="timerState"
        />
        <UiTotalTimer
          ref="timer"
          class="max-sm:flex max-sm:justify-center"
          variant="workspace"
          :timer="total"
          :state="timerState"
        />
      </div>
    </div>
  </section>
</template>
