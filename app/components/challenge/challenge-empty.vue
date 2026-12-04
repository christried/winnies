<script setup lang="ts">
// The empty Winnie of frame 03 (#414, 03-components.md `empty-state`, WW "noCh"): in the list's place while the Winnie
// has no Challenges. Its button asks the add row to take the focus; the caller does that.

defineEmits<{
  /** "Add your first Challenge" was pressed. */
  add: [];
}>();
</script>

<template>
  <div
    data-stag
    class="flex flex-col items-center gap-3.5 rounded-(--row-radius) bg-surface-sunken px-6 pt-11 pb-[46px] text-center shadow-well sm:px-10"
  >
    <!-- The Face slot: the caller puts #408's Face there, Ready, 72px. Empty, the space is kept, so the frame does not move. -->
    <slot name="face">
      <div aria-hidden="true" class="size-[72px]" />
    </slot>
    <h3 class="m-0 mt-1.5 [font-family:var(--font-display)] text-[28px] leading-[1.3] [font-weight:var(--font-weight-display)]">
      Create your first Challenge
    </h3>
    <p class="m-0 max-w-[520px] text-[17px] leading-[1.55] font-medium [text-wrap:pretty] text-text-muted">
      Type a game in the field above. Add a Win Condition if you like, such as “All stars” or “No deaths”. Every
      Challenge gets its own timer.
    </p>
    <UiButton
      variant="pinned"
      icon="arrow_upward"
      class="mt-1.5"
      @click="$emit('add')"
    >
      Add your first Challenge
    </UiButton>
  </div>
</template>
