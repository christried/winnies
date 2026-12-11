<script setup lang="ts">
// The line a Gauntlet's card carries under its name (spec #698, frame 25c, 03-components.md Part 10 "Card"): the
// Gauntlet chip, the Run it is in and its Lives. Shared Lives are the pool as shields with the number (`UiLives`); Per
// Challenge, each row has its own (#735), so the card names the setting with one shield and no pool. A Standard
// Winnie's card has no such line. The Run chip opens Runs once Runs is built (#736): until then it is a plain chip
// (`docs/design-deviations.md`). On a phone the line wraps under Winniebert's row. It only draws.
defineProps<{
  /** The current Run's number, from 1. */
  runNumber: number;
  /** The Lives of a Run. */
  lives: number;
  /** Each Challenge has the Lives on its own: no pool on the card. */
  livesPerChallenge: boolean;
  /** The pool's Lives not yet lost in the Run (Shared). */
  left: number;
}>();

const { t } = useI18n();

const CHIP = "inline-flex h-[34px] flex-none items-center gap-1.5 rounded-pill pr-[15px] pl-2.5 font-body text-sm leading-none [font-weight:var(--font-weight-heavy)] whitespace-nowrap";
</script>

<template>
  <div data-gauntlet-line class="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2.5 max-sm:gap-2.5">
    <span
      data-gauntlet-chip
      :class="CHIP"
      class="bg-(--mode-gauntlet-disc) text-(--mode-gauntlet-ink) shadow-[0_3px_0_-1px_color-mix(in_srgb,var(--mode-gauntlet-ink)_55%,transparent)]"
    >
      <UiIcon
        name="local_fire_department"
        size="sm"
        fill
        :weight="600"
      />
      {{ t("workspace.summary.gauntlet.chip") }}
    </span>
    <span
      data-run-chip
      :class="CHIP"
      class="bg-surface-sunken text-text"
    >
      <UiIcon
        name="history"
        size="sm"
        fill
        :weight="600"
      />
      {{ t("workspace.summary.gauntlet.run", { run: runNumber }) }}
    </span>
    <span
      v-if="livesPerChallenge"
      data-lives-per-challenge
      class="inline-flex min-h-[34px] items-center gap-2.5 font-body text-[15px] leading-none [font-weight:var(--font-weight-heavy)] whitespace-nowrap text-text"
    >
      <span aria-hidden="true" data-shield="full" />
      {{ t("workspace.summary.gauntlet.perChallenge", { lives }, lives) }}
    </span>
    <UiLives
      v-else
      :lives="lives"
      :left="left"
    />
  </div>
</template>
