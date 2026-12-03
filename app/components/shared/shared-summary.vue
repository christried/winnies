<script setup lang="ts">
import type { TimerStatus } from "#shared/utils/timer";
import type { WinnieState } from "#shared/utils/winnie-state";
import type { TimerState } from "~/utils/total-timer";
import { DATE_FORMAT, DATE_LOCALE } from "#shared/constants";
import { progressLine } from "~/utils/progress-bar";
import { winniePill } from "~/utils/state-pill";

// The Shared View's summary (#435, frame 17b; SharedView.dc.html's `data-hero` section): "created dd.mm.yy", the
// Winnie's name, the progress bar and line with the state pill, and the Total Timer. No Owner name (#184) and no
// Winniebert (GLOSSARY.md): the Workspace's summary (`WinnieSummary`) without its edit, its buttons and its mascot.
// The name wraps, never cut (spec #432). Presentational: props in, nothing out. Complete's gold ring (C05, #440) goes in
// the `highlight` slot, over the card.
const props = defineProps<{
  /** The Winnie's name */
  name: string;
  /** When the Winnie was made, an ISO date: shown as "created dd.mm.yy" */
  createdAt: string;
  /** The Winnie state, from `winnieState` */
  state: WinnieState;
  /** The Total Timer */
  total: TimerStatus;
  /** Won Challenges */
  won: number;
  /** All Challenges */
  challengeCount: number;
  /** Running Challenges: from two the pill says how many */
  runningCount: number;
}>();

defineSlots<{
  /** Complete's gold ring (C05), laid over the card */
  highlight?: () => unknown;
}>();

const created = computed(() => `created ${new Date(props.createdAt).toLocaleDateString(DATE_LOCALE, DATE_FORMAT)}`);
const line = computed(() => progressLine(props.won, props.challengeCount));
const pill = computed(() => winniePill(props.state, props.runningCount));
const timerState = computed<TimerState>(() => ({
  "not-started": "notStarted",
  "running": "running",
  "paused": "paused",
  "complete": "complete",
} as const)[props.state]);
</script>

<template>
  <section
    data-hero
    aria-label="Winnie summary"
    class="relative z-3 flex flex-wrap items-center gap-x-8 gap-y-[22px] rounded-(--card-radius) bg-surface py-[26px] pr-[30px] pl-[34px] shadow-raised"
  >
    <slot name="highlight" />

    <div class="relative flex min-w-0 flex-[1_1_320px] flex-col gap-3">
      <p class="m-0 font-body text-base/[1.4] font-bold text-text-muted">
        {{ created }}
      </p>
      <h1
        data-title
        class="m-0 font-display text-[48px]/[1.25] [text-wrap:pretty] [overflow-wrap:anywhere]"
      >
        {{ name }}
      </h1>
      <div class="flex flex-wrap items-center gap-3.5">
        <UiProgressBar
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
        <UiStatePill v-if="pill" :variant="pill.variant">
          {{ pill.word }}
        </UiStatePill>
      </div>
    </div>

    <div class="relative ml-auto flex flex-none flex-col items-end gap-2">
      <span aria-hidden="true" class="pr-6 font-body text-sm/[1.3] font-[800] text-text-muted">Total Timer</span>
      <UiTotalTimer
        variant="workspace"
        :timer="total"
        :state="timerState"
      />
    </div>
  </section>
</template>
