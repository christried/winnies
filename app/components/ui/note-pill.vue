<script setup lang="ts">
// The Shared View's Note button on a phone (6a-09b-phone, D53; #672): a 44px Butter pill with the note icon and the word
// "Note", gold with cocoa ink while its note shows. A tap opens the note, which its row shows inside itself
// (`SharedChallengeRow`); it has no hover preview and no popover. Its accessible name carries the note, as the desktop's
// `UiNoteButton` does, and `aria-expanded` says whether the note is open.
defineProps<{
  /** The accessible name, e.g. "Note: {note}" */
  label: string;
  /** The visible word, e.g. "Note" */
  word: string;
  /** The note shows */
  open: boolean;
  /** The id of the note it opens */
  controls: string;
}>();

const emit = defineEmits<{
  /** The pill was tapped or pressed */
  toggle: [];
}>();

const button = useTemplateRef<HTMLButtonElement>("button");

defineExpose({
  /**
   * Moves the focus to the pill, as a close puts it back.
   * @returns nothing
   */
  focus: () => button.value?.focus(),
  /**
   * The pill's element, so a press on it is not a press elsewhere.
   * @returns the button, or null before the mount
   */
  el: () => button.value,
});
</script>

<template>
  <button
    ref="button"
    type="button"
    :aria-label="label"
    :aria-expanded="open ? 'true' : 'false'"
    :aria-controls="controls"
    class="inline-flex h-11 flex-none cursor-pointer items-center gap-1.5 rounded-pill border-0 px-3.5 font-body text-[14px] leading-none font-[800] whitespace-nowrap shadow-[0_4px_0_-1px_var(--color-complete-lip)] focus-visible:outline-[length:var(--focus-width)] focus-visible:outline-offset-2 focus-visible:outline-focus focus-visible:outline-solid"
    :class="open
      ? 'bg-highlight-gold text-(--p-cocoa-900)'
      : 'bg-complete text-on-accent'"
    @click="emit('toggle')"
  >
    <UiIcon
      name="sticky_note_2"
      size="sm"
      fill
    />{{ word }}
  </button>
</template>
