<!-- app/components/ui/file-button.vue -->
<script setup lang="ts">
import type { MaterialIconName } from "~/utils/material-icons";

// A button that picks one file from the device (#614): the kit's `UiButton`, which opens the browser's file dialog
// through a file input nobody sees or tabs to. The hand-off has no file control (`docs/design-deviations.md`). It
// reports whatever was picked and checks nothing: `accept` only narrows what the dialog offers, so the caller checks
// the file.
withDefaults(defineProps<{
  /** What the dialog offers, as the input's `accept`: MIME types or extensions, comma-separated. */
  accept?: string;
  /** The button's colour: see `UiButton`. */
  variant?: "primary" | "secondary" | "ghost";
  /** The button's leading icon. */
  icon?: MaterialIconName;
  /** Stops the button, and with it the dialog. */
  disabled?: boolean;
}>(), {
  accept: undefined,
  variant: "secondary",
  icon: undefined,
  disabled: false,
});

const emit = defineEmits<{
  /** A file was picked in the dialog. Closing the dialog without one reports nothing. */
  pick: [file: File];
}>();

const input = useTemplateRef<HTMLInputElement>("input");

/**
 * Reports the picked file and empties the input, so picking the same file again reports again.
 */
function picked() {
  const file = input.value?.files?.[0];
  if (input.value)
    input.value.value = "";
  if (file)
    emit("pick", file);
}
</script>

<template>
  <span class="inline-flex">
    <UiButton
      :variant
      :icon
      :disabled
      @click="input?.click()"
    >
      <slot />
    </UiButton>
    <!-- The button is the control: the input is out of the tab order and out of the accessibility tree. -->
    <input
      ref="input"
      type="file"
      data-file-input
      hidden
      tabindex="-1"
      aria-hidden="true"
      :accept
      :disabled
      @change="picked"
    >
  </span>
</template>
