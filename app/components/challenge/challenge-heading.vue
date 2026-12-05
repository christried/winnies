<script setup lang="ts">
// The list's heading of frame 03 (#414, WW "Challenges"). No count and no cap beside it (#185). It stacks above the
// rows, so the topmost Pinned row's tape never covers it (#500).
const { t } = useI18n();
</script>

<template>
  <div data-stag class="relative z-1 flex items-baseline justify-between px-3.5">
    <h2 class="m-0 [font-family:var(--font-display)] text-xl leading-[1.45] [font-weight:var(--font-weight-display)]">
      {{ t("workspace.heading") }}
    </h2>
  </div>
</template>
