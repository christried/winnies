<script setup lang="ts">
import type { Language } from "#shared/constants";
import type { GauntletLine } from "~/utils/lives";
import { shieldsOf } from "~/utils/lives";

// A Gauntlet's line on the Overlay's card (spec #698, #737; frame 25i, 03-components.md Part 10 `ov-gline`): under the
// header, the Gauntlet chip in its Cherry pair, the Run ("Run 4", no button: the Overlay has no controls) on the card's
// well, and at the right the Lives as shields with "3 / 5"; Per Challenge "3 Lives · Per Challenge", each row having its
// own. The last Life turns the shield and the number Cherry. It shows whatever the Owner's Overlay settings say: it is
// not one of their switches. Its lengths are the frame's at the Overlay's own size; the card's zoom scales them. It
// only draws.
const props = defineProps<{
  /** The Run and the Lives, from `sharedGauntlet` */
  line: GauntletLine;
  /** The language its words are in: the card's (#545) */
  language: Language;
}>();

const t = useTranslateIn(() => props.language);
const shields = computed(() => shieldsOf(props.line.lives, props.line.left));
const last = computed(() => props.line.left === 1);

const CHIP = "inline-flex h-10 flex-none items-center gap-1.5 rounded-pill pr-3.5 pl-2.5 font-display text-[20px] leading-none [font-weight:var(--font-weight-display)] whitespace-nowrap";
</script>

<template>
  <div data-gauntlet-line class="flex flex-wrap items-center gap-2.5 px-1.5">
    <span
      data-gauntlet-chip
      :class="CHIP"
      class="bg-(--mode-gauntlet-disc) text-(--mode-gauntlet-ink) shadow-[0_3px_0_-1px_color-mix(in_srgb,var(--mode-gauntlet-ink)_55%,transparent)]"
    >
      <UiIcon
        name="local_fire_department"
        fill
        :weight="600"
        style="font-size: 22px"
      />{{ t("workspace.summary.gauntlet.chip") }}
    </span>
    <span
      data-run
      :class="CHIP"
      class="bg-(--ov-well) text-(--ov-ink) shadow-well"
    >
      <UiIcon
        name="history"
        fill
        :weight="600"
        style="font-size: 22px"
      />{{ t("workspace.summary.gauntlet.run", { run: line.runNumber }) }}
    </span>
    <span
      v-if="line.livesPerChallenge"
      data-lives-per-challenge
      class="ml-auto inline-flex items-center gap-2 font-display text-[22px] leading-none [font-weight:var(--font-weight-display)] whitespace-nowrap [--sh:26px]"
    >
      <span aria-hidden="true" data-shield="full" />
      {{ t("workspace.summary.gauntlet.perChallenge", { lives: line.lives }, line.lives) }}
    </span>
    <span
      v-else
      role="img"
      data-lives
      :data-left="line.left"
      :aria-label="t('ui.lives.label', { left: line.left, lives: line.lives }, line.lives)"
      class="ml-auto inline-flex items-center gap-2 font-display text-[22px] leading-none [font-weight:var(--font-weight-display)] whitespace-nowrap [--sh:26px]"
      :class="last ? 'text-danger-text in-data-[ov-background=dark]:text-(--p-cherry-night-text)' : undefined"
    >
      <span aria-hidden="true" class="inline-flex flex-none items-center gap-1">
        <span
          v-for="(state, index) in shields"
          :key="index"
          :data-shield="state"
        />
      </span>
      <span aria-hidden="true">{{ t("ui.lives.short", { left: line.left, lives: line.lives }) }}</span>
    </span>
  </div>
</template>
