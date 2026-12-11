<script setup lang="ts">
import type { Language } from "#shared/constants";
import type { GauntletLine } from "~/utils/lives";
import type { SharedReset } from "~/utils/shared-reset";
import { shieldsOf } from "~/utils/lives";

// The Overlay's Reset card (spec #698, #737; frame 25i, 03-components.md Part 10 `ov-reset`): a 760px Cocoa card in the
// middle of the stream for about 8 seconds after a Reset, with a white ring and a black keyline in fixed colours, so it
// reads on either Background: the Reset's Cherry disc, "Run 4 is over!", the Challenge that took the last Life, and the
// new Run with its Lives full. Its entrance and exit are the page's (`resetCardIn`, `resetCardOut`). It is no live
// region: the Overlay announces nothing (spec #432). It only draws.
const props = defineProps<{
  /** The Reset */
  reset: SharedReset;
  /** The new Run and its Lives */
  line: GauntletLine;
  /** The language its words are in: the Owner's (#545) */
  language: Language;
}>();

const t = useTranslateIn(() => props.language);
const shields = computed(() => props.line.livesPerChallenge
  ? []
  : shieldsOf(props.line.lives, props.line.left));
const run = computed(() => props.line.livesPerChallenge
  ? t("overlay.reset.runPerChallenge", { run: props.line.runNumber, lives: props.line.lives }, props.line.lives)
  : t("overlay.reset.run", { run: props.line.runNumber, left: props.line.left, lives: props.line.lives }, props.line.lives));
</script>

<template>
  <div
    data-reset-card
    class="pointer-events-none absolute top-1/2 left-1/2 z-70 box-border flex w-[760px] [transform:translate(-50%,-50%)] flex-col items-center gap-2.5 rounded-[48px] bg-(--p-cocoa-900) px-12 pt-[30px] pb-9 text-center text-(--p-pink-50) [box-shadow:0_0_0_5px_var(--p-pink-50),0_0_0_10px_#000,0_16px_0_6px_#2A1823,0_40px_60px_rgba(0,0,0,.5)]"
  >
    <span
      aria-hidden="true"
      class="flex size-[84px] flex-none items-center justify-center rounded-full bg-(--p-cherry-500) text-[#fff] shadow-[0_5px_0_-1px_var(--p-cherry-700)]"
    >
      <UiIcon
        name="restart_alt"
        fill
        :weight="600"
        style="font-size: 50px"
      />
    </span>
    <b class="font-display text-[64px] leading-[1.2] [font-weight:var(--font-weight-display)]">{{ t("overlay.reset.title", { run: reset.endedRun }) }}</b>
    <span class="font-body text-[28px] leading-[1.4] font-extrabold">{{ t("overlay.reset.game", { game: reset.game }) }}</span>
    <span class="mt-1.5 flex items-center justify-center gap-3.5 font-body text-2xl leading-none font-extrabold [--sh:28px]">
      <span
        v-if="shields.length"
        aria-hidden="true"
        class="inline-flex flex-none items-center gap-1"
      >
        <span
          v-for="(state, index) in shields"
          :key="index"
          :data-shield="state"
        />
      </span>
      {{ run }}
    </span>
  </div>
</template>
