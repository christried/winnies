<script setup lang="ts">
import type { ComponentPublicInstance } from "vue";
import type { TimerStatus } from "#shared/utils/timer";
import type { WinnieState } from "#shared/utils/winnie-state";
import type { TimerState } from "~/utils/total-timer";
import { progressLine } from "~/utils/progress-bar";

// The Shared View's summary (#435, frame 17b; SharedView.dc.html's `data-hero` section): the Winnie's name, the
// progress bar and line, and the Total Timer. No state pill and no "created" (#499): the Total Timer's spoken state says
// where the Winnie stands. No Owner name (#184) and no
// Winniebert (GLOSSARY.md): the Workspace's summary (`WinnieSummary`) without its edit, its buttons and its mascot.
// The name wraps, never cut (spec #432). Presentational: props in, nothing out. `celebrate()` plays the summary's part of
// the first Complete (C05, #440): the gold ring around the card, the Total Timer's digits waving, the progress flashing.
const props = defineProps<{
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
}>();

const m = useWinniesMotion();
const ring = useTemplateRef<HTMLElement>("ring");
// The progress bar's track and the Total Timer's well are their components' roots.
const progress = useTemplateRef<ComponentPublicInstance>("progress");
const timer = useTemplateRef<ComponentPublicInstance>("timer");

const line = computed(() => progressLine(props.won, props.challengeCount));
const timerState = computed<TimerState>(() => ({
  "not-started": "notStarted",
  "running": "running",
  "paused": "paused",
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
    aria-label="Winnie summary"
    class="relative z-3 flex flex-wrap items-center gap-x-8 gap-y-[22px] rounded-(--card-radius) bg-surface py-[26px] pr-[30px] pl-[34px] shadow-(--shadow-raised-shared) max-sm:px-5"
  >
    <!-- Complete's gold ring (C05): hidden at rest, shown and faded by `celebrate()`. -->
    <span
      ref="ring"
      data-complete-ring
      aria-hidden="true"
      class="pointer-events-none absolute -inset-3.5 rounded-[72px] opacity-0 [box-shadow:0_0_0_5px_var(--color-highlight-gold),0_0_32px_8px_var(--color-highlight-gold)]"
    />

    <div class="relative flex min-w-0 flex-[1_1_320px] flex-col gap-3">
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
          label="Progress"
          :running="state === 'running'"
        />
        <span
          v-if="challengeCount > 0"
          data-progress-line
          class="font-display text-[20px] leading-[1.45] whitespace-nowrap"
        >{{ line }}</span>
        <span v-else class="font-body text-lg font-bold text-text-muted">{{ line }}</span>
      </div>
    </div>

    <div class="relative ml-auto flex flex-none flex-col items-end gap-2">
      <span aria-hidden="true" class="pr-6 font-body text-sm/[1.3] font-[800] text-text-muted">Total Timer</span>
      <UiTotalTimer
        ref="timer"
        variant="workspace"
        :timer="total"
        :state="timerState"
      />
    </div>
  </section>
</template>
