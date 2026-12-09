<script setup lang="ts">
import type { ComponentPublicInstance } from "vue";
import type { WinniebertMood } from "#shared/utils/mood";
import type { TimerStatus } from "#shared/utils/timer";
import type { WinnieState } from "#shared/utils/winnie-state";
import type { TimerState } from "~/utils/total-timer";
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
// A Given up Winnie (spec #165) shows the Given up pill above the Total Timer: its word and its flag. Its designed look
// and its highlight are #723's.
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
}>(), { boopable: true });

/** Winniebert's width in px: the Workspace card's 180, scaled to this summary's name and progress rows. */
const WINNIEBERT_SIZE = 120;

const { t } = useI18n();
const m = useWinniesMotion();
const ring = useTemplateRef<HTMLElement>("ring");
// The progress bar's track and the Total Timer's well are their components' roots.
const progress = useTemplateRef<ComponentPublicInstance>("progress");
const timer = useTemplateRef<ComponentPublicInstance>("timer");

const line = computed(() => progressLine(t, props.won, props.challengeCount));
const timerState = computed<TimerState>(() => ({
  "not-started": "notStarted",
  "running": "running",
  "paused": "paused",
  "given-up": "givenUp",
  "complete": "complete",
} as const)[props.state]);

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

defineExpose({
  /** Plays the summary's part of the first Complete (C05). */
  celebrate,
});
</script>

<template>
  <section
    data-hero
    :aria-label="$t('shared.summary.label')"
    class="relative z-3 flex flex-wrap items-center gap-x-8 gap-y-[22px] rounded-(--card-radius) bg-surface py-[26px] pr-[30px] pl-[34px] shadow-(--shadow-raised-shared) max-sm:px-5"
  >
    <!-- Complete's gold ring (C05): hidden at rest, shown and faded by `celebrate()`. -->
    <span
      ref="ring"
      data-complete-ring
      aria-hidden="true"
      class="pointer-events-none absolute -inset-3.5 rounded-[72px] opacity-0 [box-shadow:0_0_0_5px_var(--color-highlight-gold),0_0_32px_8px_var(--color-highlight-gold)]"
    />

    <div class="relative flex min-w-0 flex-[1_1_472px] items-center gap-x-8 max-sm:gap-x-4">
      <UiWinniebertButton
        v-if="boopable"
        :mood="mood"
        :size="WINNIEBERT_SIZE"
      />
      <UiWinniebert
        v-else
        :mood="mood"
        :size="WINNIEBERT_SIZE"
      />

      <div class="flex min-w-0 flex-1 flex-col gap-3">
        <h1
          data-title
          class="m-0 font-display text-[48px]/[1.25] [text-wrap:pretty] [overflow-wrap:anywhere] max-sm:text-[34px]/[1.25]"
        >
          {{ name }}
        </h1>
        <div class="flex flex-wrap items-center gap-3.5">
          <UiProgressBar
            ref="progress"
            class="max-w-[360px] min-w-40 flex-1"
            :won="won"
            :total="challengeCount"
            :label="$t('shared.summary.progress')"
            :running="state === 'running'"
          />
          <span
            v-if="challengeCount > 0"
            data-progress-line
            class="font-display text-[20px] leading-[1.45] [text-wrap:balance] whitespace-nowrap max-sm:whitespace-normal"
          >{{ line }}</span>
          <span v-else class="font-body text-lg font-bold text-text-muted">{{ line }}</span>
        </div>
      </div>
    </div>

    <div class="relative ml-auto flex flex-none flex-col items-end gap-3">
      <UiStatePill v-if="state === 'given-up'" variant="given-up" />
      <UiTotalTimer
        ref="timer"
        variant="workspace"
        :timer="total"
        :state="timerState"
      />
    </div>
  </section>
</template>
