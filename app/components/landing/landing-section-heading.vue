<script lang="ts" setup>
// The head of a Landing section (frame 19a): the section's heading and its lead line, centred. Plain since #528: no
// kicker chip above the heading, and the lead line sits in a sunken well in full text colour, so it reads on the
// patterned page in both themes. How it works and the example run share it. It draws only. As it scrolls into view the
// heading drops in as the hero's wordmark does and the lead line rises after it (#650, `useLandingEntrance`).
defineProps<{
  /** The heading's id, which the section names in `aria-labelledby`. */
  id: string;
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
    <h2
      :id
      data-entrance="drop"
      class="m-0 origin-bottom font-display text-[64px]/[1.25] [font-weight:var(--font-weight-display)] text-balance max-sm:text-[40px]/[1.25]"
    >
      {{ title }}
    </h2>
    <p
      data-entrance="rise"
      class="m-0 max-w-[760px] rounded-[28px] bg-surface-sunken px-7 py-4 text-[21px]/[1.6] font-bold text-pretty text-text shadow-well max-sm:rounded-[24px] max-sm:px-5 max-sm:py-3.5 max-sm:text-lg/[1.55]"
    >
      <slot />
    </p>
  </div>
</template>
