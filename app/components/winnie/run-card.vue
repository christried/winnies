<script setup lang="ts">
import type { RunOutcome } from "#shared/constants";
import type { CurrentRunPart, RunPart } from "#shared/utils/runs";
import type { TimerStatus } from "#shared/utils/timer";
import type { MaterialIconName } from "~/utils/material-icons";
import type { RunCardWords } from "~/utils/runs";
import type { MessageKey } from "~/utils/translate";
import { runPartLine } from "~/utils/runs";

// One Run in Runs (spec #698, #736, frame 25g, 03-components.md Part 10 `run`): its number on a disc, its title, how it
// ended or the current Run's Lives, "2 / 4 won", its length, and a chevron that shows its Challenges' table (`rtab`):
// each Challenge's time and Losses in the Run and how it ended it. The current Run is ringed, with "Now" and a length
// that runs. On a phone the length and "won" go on a line of their own, and each Challenge's time and Losses on a line
// under its game. The table's columns are as wide as their widest cell, at least the frame's, so "Losses" and "Last
// Life" fit in every language (spec #791): its rows are the table's subgrid. It only draws.
const props = defineProps<{
  /** Its number, from 1. */
  number: number;
  /** What it says, from `endedRunCard` or `currentRunCard`. */
  words: RunCardWords;
  /** It is the current Run: ringed, with "Now". */
  now?: boolean;
  /** Its length, running while the current Run's Total Timer runs. */
  length: TimerStatus;
  /** Each Challenge's part in it. */
  challenges: readonly (RunPart | CurrentRunPart)[];
}>();

/** Its Challenges' table is shown. */
const open = defineModel<boolean>("open", { default: false });

const { t } = useI18n();
const tableId = useId();

/** How an outcome looks: its icon, its words and its pill's colours. */
interface OutcomeLook {
  /** The pill's icon */
  icon: MaterialIconName;
  /** Its words */
  label: MessageKey;
  /** Its colours */
  class: string;
}

const OUTCOMES: Record<RunOutcome, OutcomeLook> = {
  won: { icon: "check_circle", label: "runs.outcome.won", class: "bg-won text-on-accent" },
  ended: { icon: "heart_broken", label: "runs.outcome.lastLife", class: "bg-danger-surface text-danger-text shadow-[inset_0_0_0_2px_var(--color-danger)]" },
  open: { icon: "radio_button_unchecked", label: "runs.outcome.open", class: "bg-surface-sunken text-text-muted" },
};

/**
 * A Challenge's part as a timer: its time, running in the current Run while its Challenge Timer runs.
 * @param part its part
 * @returns its time
 */
function partTimer(part: RunPart | CurrentRunPart): TimerStatus {
  return {
    accumulatedSeconds: part.seconds,
    runningSince: "runningSince" in part
      ? part.runningSince
      : null,
  };
}

const lengthState = computed(() => props.length.runningSince ? "running" as const : "paused" as const);
</script>

<template>
  <li
    data-run
    :data-now="now || undefined"
    class="flex flex-col gap-2.5 rounded-[26px] py-2.5 pr-3 pl-2.5"
    :class="now
      ? 'bg-running-surface shadow-[0_0_0_3px_var(--color-running-ring)]'
      : 'bg-surface-raised shadow-[0_4px_0_-1px_var(--color-lip),inset_0_0_0_2px_var(--color-border)]'"
  >
    <div
      class="grid min-h-12 grid-cols-[52px_minmax(0,1fr)_auto_auto_44px] items-center gap-3.5 max-sm:grid-cols-[44px_minmax(0,1fr)_44px] max-sm:gap-x-2.5 max-sm:gap-y-0.5"
    >
      <span
        aria-hidden="true"
        class="flex size-12 flex-none items-center justify-center rounded-full [font-family:var(--font-display)] text-[19px] leading-none [font-weight:var(--font-weight-display)] max-sm:row-span-2 max-sm:size-11"
        :class="now
          ? 'bg-accent text-on-accent shadow-[0_4px_0_-1px_var(--color-accent-lip)]'
          : 'bg-surface-sunken text-text shadow-well'"
      >{{ number }}</span>
      <span class="flex min-w-0 flex-col gap-0.5 max-sm:contents">
        <span class="[font-family:var(--font-display)] text-[17px] leading-[1.3] [font-weight:var(--font-weight-display)] text-text max-sm:col-start-2 max-sm:row-start-1">
          {{ words.title }}
          <span
            v-if="now"
            class="ml-1.5 inline-flex h-6 items-center rounded-pill bg-accent px-2.5 align-[2px] font-body text-xs leading-none [font-weight:var(--font-weight-heavy)] text-on-accent"
          >{{ t("runs.now") }}</span>
        </span>
        <span class="flex min-w-0 flex-wrap items-center gap-1.5 font-body text-[13.5px] leading-[1.35] font-bold text-text-muted max-sm:col-start-2 max-sm:row-start-2">
          <UiIcon
            :name="now ? 'shield' : 'heart_broken'"
            size="sm"
            fill
            :weight="600"
            class="text-[16px]!"
            :class="!now && 'text-danger-text'"
          />
          {{ words.meta }}
        </span>
      </span>
      <span class="font-body text-sm leading-none [font-weight:var(--font-weight-heavy)] whitespace-nowrap text-text max-sm:hidden">{{ words.won }}</span>
      <UiTotalTimer
        variant="row"
        :timer="length"
        :state="lengthState"
        :label="t('runs.length', { run: number })"
        class="[--timer-row-size:19px] max-sm:hidden"
      />
      <UiIconButton
        :icon="open ? 'expand_less' : 'expand_more'"
        variant="ghost"
        size="sm"
        :label="open ? words.hide : words.show"
        :aria-expanded="open ? 'true' : 'false'"
        :aria-controls="open ? tableId : undefined"
        class="justify-self-end max-sm:col-start-3 max-sm:row-span-2 max-sm:row-start-1"
        @click="open = !open"
      />
    </div>
    <!-- On a phone the length and "won" have a line of their own under the title (frame 25g-phone). -->
    <div class="flex items-center gap-2.5 pl-[54px] sm:hidden">
      <UiTotalTimer
        variant="row"
        :timer="length"
        :state="lengthState"
        :label="t('runs.length', { run: number })"
        class="[--timer-row-size:19px]"
      />
      <span class="flex-1" />
      <span class="font-body text-sm leading-none [font-weight:var(--font-weight-heavy)] whitespace-nowrap text-text">{{ words.won }}</span>
    </div>
    <div
      v-if="open"
      :id="tableId"
      data-run-table
      role="table"
      :aria-label="t('runs.table', { run: number })"
      class="mx-0.5 mb-1 ml-[66px] flex flex-col gap-0.5 rounded-[20px] bg-surface px-3 py-1.5 shadow-[inset_0_0_0_2px_var(--color-border)] max-sm:ml-0.5 sm:grid sm:grid-cols-[minmax(0,1fr)_minmax(92px,auto)_minmax(74px,auto)_minmax(104px,auto)] sm:gap-x-2.5"
    >
      <div
        role="row"
        class="col-span-full grid min-h-[30px] grid-cols-subgrid items-center gap-2.5 font-body text-xs leading-none [font-weight:var(--font-weight-heavy)] whitespace-nowrap text-text-muted max-sm:hidden"
      >
        <span role="columnheader">{{ t("runs.columns.challenge") }}</span>
        <span role="columnheader" class="text-right">{{ t("runs.columns.time") }}</span>
        <span role="columnheader" class="text-right">{{ t("runs.columns.losses") }}</span>
        <span role="columnheader">{{ t("runs.columns.outcome") }}</span>
      </div>
      <div
        v-for="part in challenges"
        :key="part.challengeId"
        data-run-part
        role="row"
        class="col-span-full grid min-h-10 grid-cols-[minmax(0,1fr)_auto] items-center gap-2.5 font-body text-sm leading-[1.3] font-bold text-text shadow-[0_-2px_0_var(--color-border)] first-of-type:shadow-none max-sm:gap-y-0.5 max-sm:py-1.5 sm:grid-cols-subgrid"
      >
        <span role="cell" class="min-w-0 [overflow-wrap:anywhere]">{{ part.game }}</span>
        <span role="cell" class="flex justify-end max-sm:hidden">
          <UiTotalTimer
            variant="row"
            :timer="partTimer(part)"
            :state="partTimer(part).runningSince ? 'running' : 'paused'"
            :label="t('runs.columns.time')"
            class="[--timer-row-size:15px]"
          />
        </span>
        <span role="cell" class="text-right [font-family:var(--font-display)] text-[15px] leading-none [font-weight:var(--font-weight-display)] max-sm:hidden">{{ part.losses }}</span>
        <span role="cell" class="max-sm:col-start-2 max-sm:row-start-1">
          <span
            data-outcome
            class="inline-flex h-7 items-center justify-center gap-1 rounded-pill pr-2.5 pl-[7px] font-body text-[12.5px] leading-none [font-weight:var(--font-weight-heavy)] whitespace-nowrap"
            :class="OUTCOMES[part.outcome].class"
          >
            <UiIcon
              :name="OUTCOMES[part.outcome].icon"
              size="sm"
              fill
              :weight="600"
              class="text-[16px]!"
            />
            {{ t(OUTCOMES[part.outcome].label) }}
          </span>
        </span>
        <span role="cell" class="col-span-2 font-body text-[13px] leading-[1.35] font-bold text-text-muted sm:hidden">{{ runPartLine(t, part) }}</span>
      </div>
    </div>
  </li>
</template>
