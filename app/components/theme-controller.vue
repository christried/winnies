<script lang="ts" setup>
import type { ThemePreference } from "~~/shared/constants";
import type { MaterialIconName } from "~/utils/material-icons";

// Today's theme button, moved into the nav as it is (#394); #397 replaces it with the theme popover. It only draws and
// reports: its caller holds `usePreference()`, so a story renders it without the Nuxt app.
const props = defineProps<{
  /** The preference in force. */
  preference: ThemePreference;
}>();

const emit = defineEmits<{
  /** The next preference was chosen. */
  change: [preference: ThemePreference];
}>();

/** How one preference is presented. */
interface ThemeOption {
  /** Tooltip, accessible name and screen-reader announcement */
  label: string;
  /** Shown while this preference is active */
  icon: MaterialIconName;
}

const OPTIONS: Record<ThemePreference, ThemeOption> = {
  system: { label: "System", icon: "contrast" },
  light: { label: "Light", icon: "light_mode" },
  dark: { label: "Dark", icon: "dark_mode" },
};

// Filled only after a click, so nothing is announced on page load
const announcement = ref("");

/**
 * Advances to the next preference: system → light → dark → system.
 */
function cycle() {
  const next = nextThemePreference(props.preference);

  announcement.value = `${OPTIONS[next].label} theme`;
  emit("change", next);
}
</script>

<template>
  <div>
    <UiIconButton
      variant="ghost"
      :icon="OPTIONS[preference].icon"
      :label="`Theme: ${OPTIONS[preference].label}. Change theme`"
      @click="cycle()"
    />
    <span class="sr-only" aria-live="polite">{{ announcement }}</span>
  </div>
</template>
