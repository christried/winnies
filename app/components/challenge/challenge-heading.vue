<script setup lang="ts">
// The list's heading of frame 03 (#414, WW "Challenges"). No count and no cap beside it (#185). It stacks above the
// rows, so the topmost Pinned row's tape never covers it (#500). In order says nothing beside it: the rows' Up now and
// their locks say it (spec #791). Below it a gap of 20px with the page's 8px (#821): the tallest chip that sticks out
// above a row, the Kawaii Pinned tape at −10°, reaches about 18px above it, "Up now" at −4° about 15px, so neither on the
// first row runs into the heading. It drops in with the Workspace's entrance, as the Shared View's heading does (#821).

const { t } = useI18n();
</script>

<template>
  <div
    data-stag
    data-entrance="drop"
    class="relative z-1 mb-3 flex flex-wrap items-center gap-x-3.5 gap-y-2 px-3.5"
  >
    <h2 class="m-0 mr-1 [font-family:var(--font-display)] text-xl leading-[1.45] [font-weight:var(--font-weight-display)]">
      {{ t("workspace.heading") }}
    </h2>
  </div>
</template>
