<!-- app/components/ui/info-popover.vue -->
<script setup lang="ts">
// The info icon beside a field or a count (spec #629): an explanation that would otherwise sit under it as a hint. A
// resting mouse and the keyboard's focus open it, as any tooltip; a tap opens and closes it on a touch screen, and a tap
// anywhere else closes it; Esc closes it with the focus kept. The bubble is `UiTooltip`'s, with no new design: it describes
// the button, so a screen reader hears the label as the name and the explanation as the description. The icon is a size up
// from a field hint's and in the full text colour. It shows under every Dialect: Broadcast has no tooltip because nobody
// points at the Overlay, but an info icon exists only for its explanation, and a button that opened nothing would be dead.
// It is the one place an explanation of a control goes (#796, `CODING_STANDARDS.md`): never a line with an "i" in the page.
defineProps<{
  /** The button's accessible name, such as "About Target". */
  label: string;
  /** The explanation the popover shows. */
  text: string;
  /**
   * The bubble's id, for a control beside the icon that the explanation describes too: a switch out of reach and why
   * (#796). A fresh one otherwise.
   */
  bubbleId?: string;
}>();
</script>

<template>
  <UiTooltip
    v-slot="{ trigger }"
    :text="text"
    :bubble-id="bubbleId"
    press-toggles
    in-broadcast
  >
    <button
      type="button"
      :aria-label="label"
      class="inline-flex shrink-0 cursor-help items-center justify-center rounded-full align-middle text-text focus-halo-outline outline-none"
      v-bind="trigger"
    >
      <UiIcon name="info" size="md" />
    </button>
  </UiTooltip>
</template>
