<script setup lang="ts">
import type { ResetBannerWords } from "~/utils/shared-reset";

// The Shared View's Reset banner (spec #698, #737; frame 25h, 03-components.md Part 10 `reset-banner`): a Cocoa banner
// under the summary for about 20 seconds after a Reset, with the Reset's Cherry disc, "Run 4 is over!" and which
// Challenge took the last Life, and a ring at its right that empties over the 20 seconds (decoration only). The page
// says the Reset once in its live region, so the banner is no live region of its own. On a phone it is the kit's
// `reset-banner--phone`: the disc at the top, smaller words. Its entrance and its fold are the container's
// (`resetBannerIn`, `resetBannerOut`). It only draws.
defineProps<{
  /** What it says, from `resetBannerWords` */
  words: ResetBannerWords;
  /** The share of its 20 seconds left, 1 to 0: the ring's fill */
  left: number;
}>();
</script>

<template>
  <section
    data-reset-banner
    :aria-label="words.title"
    class="relative z-2 box-border flex items-center gap-[18px] overflow-hidden rounded-[38px] bg-text py-[18px] pr-[22px] pl-[18px] text-surface [box-shadow:0_0_0_var(--border-keyline,4px)_var(--color-keyline),0_10px_0_0_color-mix(in_srgb,var(--color-text)_55%,#000)] max-sm:items-start max-sm:gap-3 max-sm:rounded-[30px] max-sm:pt-3.5 max-sm:pr-4 max-sm:pb-4 max-sm:pl-3.5"
  >
    <span
      aria-hidden="true"
      class="flex size-[60px] flex-none items-center justify-center rounded-full bg-danger text-[#fff] shadow-[0_4px_0_-1px_var(--color-danger-text)] max-sm:size-12"
    >
      <UiIcon
        name="restart_alt"
        fill
        :weight="600"
        class="text-[26px]!"
      />
    </span>
    <span class="flex min-w-0 flex-1 flex-col gap-1">
      <span class="font-display text-[26px] leading-[1.3] [font-weight:var(--font-weight-display)] max-sm:text-[19px]">{{ words.title }}</span>
      <span class="font-body text-base leading-[1.4] [font-weight:var(--font-weight-strong)] [text-wrap:pretty] text-[color-mix(in_srgb,var(--color-surface)_82%,transparent)] max-sm:text-sm">{{ words.sub }}</span>
    </span>
    <span
      data-banner-clock
      aria-hidden="true"
      class="relative size-[34px] flex-none rounded-full after:absolute after:inset-[5px] after:rounded-full after:bg-text after:content-['']"
      :style="{ background: `conic-gradient(var(--color-surface) ${left * 100}%, color-mix(in srgb, var(--color-surface) 25%, transparent) 0)` }"
    />
  </section>
</template>
