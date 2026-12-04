<script lang="ts" setup>
import type { MaterialIconName } from "~/utils/material-icons";

// The head of a Landing section (frame 19a): a small kicker chip with an icon, the section's heading and its lead line,
// centred. The sections of #461 share it; the example run (#462) may too. It draws only.
defineProps<{
  /** The heading's id, which the section names in `aria-labelledby`. */
  id: string;
  /** The kicker chip's icon. */
  icon: MaterialIconName;
  /** The kicker chip's words. */
  kicker: string;
  /** The heading, a level 2. */
  title: string;
}>();

defineSlots<{
  /** The lead line under the heading. */
  default: () => unknown;
}>();
</script>

<template>
  <div class="flex flex-col items-center gap-4 text-center">
    <span class="flex h-[38px] items-center gap-2 rounded-[19px] bg-surface pr-4 pl-3 font-body text-[15px]/none font-[800] shadow-[0_5px_0_-1px_var(--color-lip)]">
      <UiIcon
        :name="icon"
        size="md"
        fill
        class="text-text-accent"
      />{{ kicker }}
    </span>
    <h2
      :id
      class="m-0 font-display text-[64px]/[1.25] [font-weight:var(--font-weight-display)] text-balance max-sm:text-[40px]/[1.25]"
    >
      {{ title }}
    </h2>
    <p class="m-0 max-w-[760px] text-[21px]/[1.6] font-medium text-pretty text-text-muted max-sm:text-lg/[1.55]">
      <slot />
    </p>
  </div>
</template>
