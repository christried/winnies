<script setup lang="ts">
// The list's heading of frame 03 (#414, WW "Challenges"). No count and no cap beside it (#185). It stacks above the
// rows, so the topmost Pinned row's tape never covers it (#500). In order says nothing beside it: the rows' Up now and
// their locks say it (spec #791). Below it a gap of 12px on top of the page's 8px, so no chip that sticks out above the
// first row reaches it in either Look (#821): the Pinned tape, 10px above the row and turned −10° (about 18px in all),
// and Up now, 12px above it and turned −4°.

const { t } = useI18n();
</script>

<template>
  <div data-stag class="relative z-1 mb-3 flex flex-wrap items-center gap-x-3.5 gap-y-2 px-3.5">
    <h2 class="m-0 mr-1 [font-family:var(--font-display)] text-xl leading-[1.45] [font-weight:var(--font-weight-display)]">
      {{ t("workspace.heading") }}
    </h2>
  </div>
</template>
