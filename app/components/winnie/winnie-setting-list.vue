<script setup lang="ts">
// The hand-off's `setting-list` (#727, `phone-part7.md`): one raised list per group in place of a card per setting, its
// rows (`WinnieSettingRow`) divided by 2px lines.
defineSlots<{
  /** The rows. */
  default: () => unknown;
}>();
</script>

<template>
  <div data-setting-list class="flex flex-col divide-y-2 divide-border rounded-[26px] bg-surface-raised px-3.5 py-0.5 shadow-raised minimal:divide-y minimal:rounded-xl">
    <slot />
  </div>
</template>
