<script setup lang="ts">
import type { TimerStatus } from "#shared/utils/timer";
import type { TimerState } from "~/utils/total-timer";

// A Gauntlet's "This Run" well (spec #698, #735, frame 25c, 03-components.md Part 10 `well--run`): the current Run's time
// by the Total Timer, with 34px digits, left of the Total Timer's well, so the Total Timer stays the big clock. On a phone
// it is a line under the Total Timer (`runline`, 44px). The Shared View's summary carries it (#737, frame 25h); the
// Workspace's card has the Run's time as its big clock instead (frame 33a, #801). It only draws.
defineProps<{
  /** The Run's time by the Total Timer */
  run: TimerStatus;
  /** The Total Timer's state, whose ink it takes */
  state: TimerState;
}>();

const { t } = useI18n();
</script>

<template>
  <div
    data-run-well
    class="flex h-[100px] flex-col items-start justify-center gap-1 rounded-[34px] bg-surface-sunken px-6 shadow-well max-sm:order-last max-sm:h-auto max-sm:min-h-11 max-sm:flex-row max-sm:items-center max-sm:justify-center max-sm:gap-2.5 max-sm:rounded-pill max-sm:px-[18px] max-sm:py-1.5"
  >
    <span aria-hidden="true" class="font-body text-[13px] leading-none [font-weight:var(--font-weight-heavy)] whitespace-nowrap text-text-muted">
      {{ t("workspace.summary.gauntlet.thisRun") }}
    </span>
    <UiTotalTimer
      variant="row"
      :timer="run"
      :state="state"
      :label="t('workspace.summary.gauntlet.thisRun')"
      class="[--timer-row-size:34px] max-sm:[--timer-row-size:24px]"
    />
  </div>
</template>
