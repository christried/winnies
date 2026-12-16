<!-- app/components/ui/player-add-button.vue -->
<script setup lang="ts">
// The Bench's + Player (spec #481, 03-components.md `add-player`, frame 30b): a 44px pill with a 2px dashed border on a
// desktop, a dashed 40px circle with the word under it on a phone. It reads "Player" and is named "Add a Player". It
// opens the name field, empty, where the new seat will be: the caller's `click`, which falls through to the button.
defineProps<{
  /** Stops presses: the Winnie stands still. */
  disabled?: boolean;
}>();
</script>

<template>
  <button
    type="button"
    data-player-add
    :disabled="disabled"
    :aria-label="$t('workspace.bench.addLabel')"
    class="relative box-border inline-flex h-11 flex-none cursor-pointer appearance-none items-center gap-1.5 rounded-pill border-2 border-dashed border-control-lip bg-transparent py-0 pr-4 pl-3 [font-family:var(--font-display)] text-[15px] leading-none [font-weight:var(--font-weight-display)] whitespace-nowrap text-text outline-none disabled:cursor-not-allowed disabled:opacity-50 max-sm:h-auto max-sm:w-14 max-sm:flex-col max-sm:gap-[5px] max-sm:rounded-[22px] max-sm:border-0 max-sm:px-0 max-sm:pt-0 max-sm:pb-0.5 max-sm:font-body max-sm:text-[11.5px] max-sm:leading-[1.2] max-sm:font-bold [&:is(:focus-visible,.is-focus)]:shadow-[0_0_0_3px_var(--color-focus)] enabled:[&:is(:hover,.is-hover)]:bg-control-hover max-sm:enabled:[&:is(:hover,.is-hover)]:bg-transparent"
  >
    <span class="flex items-center justify-center max-sm:size-10 max-sm:rounded-full max-sm:border-2 max-sm:border-dashed max-sm:border-control-lip">
      <UiIcon name="add" />
    </span>
    <span>{{ $t("workspace.bench.add") }}</span>
  </button>
</template>
