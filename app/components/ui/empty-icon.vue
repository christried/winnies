<script setup lang="ts">
import type { MaterialIconName } from "~/utils/material-icons";

// The empty state's icon (the kit's `empty-ic`, spec #653, 03-components.md Part 15): where Kawaii draws Winniebert or a
// Face in an empty state or a dialog's head, Minimal draws a muted icon in a sunken circle, 56px or 44px. It only shows.

withDefaults(defineProps<{
  /** The icon, by the hand-off's name */
  icon: MaterialIconName;
  /** 56px in an empty state, 44px in a dialog's head */
  size?: 56 | 44;
}>(), { size: 56 });
</script>

<template>
  <span
    data-empty-icon
    aria-hidden="true"
    class="flex flex-none items-center justify-center rounded-round bg-surface-sunken text-text-muted shadow-well"
    :class="size === 56 ? 'size-14' : 'size-11'"
  >
    <UiIcon
      :name="icon"
      size="lg"
      fill
    />
  </span>
</template>
