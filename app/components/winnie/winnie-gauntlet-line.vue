<script setup lang="ts">
// The line a Gauntlet's card carries under its name (spec #698, frame 25c, 03-components.md Part 10 "Card"): the
// Gauntlet chip, the Run it is in and its Lives. Shared Lives are the pool as shields with the number (`UiLives`); Per
// Challenge, each row has its own (#735), so the card names the setting with one shield and no pool. A Standard
// Winnie's card has no such line. The Run chip opens Runs (#736). On a phone the line wraps under Winniebert's row, but
// on the Workspace's card in Kawaii (`besideWinniebert`, frame 33a-phone, #801): there the chips sit beside Winniebert
// under the name and the Lives take a line of their own. The line is then no box on a phone, so the card's grid places
// the chips in Winniebert's column beside him and the Lives across the card. It only draws.
withDefaults(defineProps<{
  /** The current Run's number, from 1. */
  runNumber: number;
  /** The Lives of a Run. */
  lives: number;
  /** Each Challenge has the Lives on its own: no pool on the card. */
  livesPerChallenge: boolean;
  /** The pool's Lives not yet lost in the Run (Shared). */
  left: number;
  /**
   * On a phone, the chips beside Winniebert in the card's two-column grid and the Lives on a line of their own across it
   * (frame 33a-phone).
   */
  besideWinniebert?: boolean;
}>(), { besideWinniebert: false });

const emit = defineEmits<{
  /** The Run chip was pressed: Runs opens. */
  runs: [];
}>();

const { t } = useI18n();

const CHIP = "inline-flex h-[34px] flex-none items-center gap-1.5 rounded-pill pr-[15px] pl-2.5 font-body text-sm leading-none [font-weight:var(--font-weight-heavy)] whitespace-nowrap";
</script>

<template>
  <div
    data-gauntlet-line
    class="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2.5 max-sm:gap-2.5"
    :class="besideWinniebert && 'max-sm:contents'"
  >
    <!-- The chips: one box beside Winniebert on a phone, 8px under the name (the grid's 16px less 8px); where the two do
         not fit beside him, the Run chip wraps under the Gauntlet chip, still beside him. Else no box. -->
    <span
      data-gauntlet-chips
      class="contents"
      :class="besideWinniebert && 'max-sm:col-start-2 max-sm:-mt-2 max-sm:flex max-sm:min-w-0 max-sm:flex-wrap max-sm:items-center max-sm:gap-2.5 max-sm:self-start'"
    >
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
      <UiRunChip
        :text="t('workspace.summary.gauntlet.run', { run: runNumber })"
        :label="t('runs.chip', { run: runNumber })"
        @click="emit('runs')"
      />
    </span>
    <span
      v-if="livesPerChallenge"
      data-lives-per-challenge
      class="inline-flex min-h-[34px] items-center gap-2.5 font-body text-[15px] leading-none [font-weight:var(--font-weight-heavy)] whitespace-nowrap text-text"
      :class="besideWinniebert && 'max-sm:col-span-2 max-sm:justify-self-start'"
    >
      <span aria-hidden="true" data-shield="full" />
      {{ t("workspace.summary.gauntlet.perChallenge", { lives }, lives) }}
    </span>
    <UiLives
      v-else
      :lives="lives"
      :left="left"
      :class="besideWinniebert && 'max-sm:col-span-2 max-sm:justify-self-start'"
    />
  </div>
</template>
