<script setup lang="ts">
// The head of a fold (#797): one button across the width with the fold's title, a one-line summary of what it holds
// while folded (cut where it is too long, and then whole on hover, the button's keyboard focus and a long press, #823), and a chevron that turns when it opens. The button is named by what it shows, the title and, folded, the
// summary after a comma; `aria-expanded` says whether it is open. The Winnie settings' groups fold with it
// (`WinnieSettingsGroup`): the hand-off has no fold there (`docs/design-deviations.md`), so it takes the heading's look
// of `settings-group` and the Briefing's chevron. Presentational: whether it is open comes in, a press goes out.
defineProps<{
  /** The fold's title, the button's name. */
  title: string;
  /** What the fold holds, in one line, shown while folded. */
  summary: string;
  /** Whether the fold is open. */
  open: boolean;
  /** The id of what the fold opens. */
  controls: string;
  /** The id the title carries, so a region around the fold can be named by it. */
  titleId: string;
}>();

const emit = defineEmits<{
  /** The head was pressed: open the fold, or fold it. */
  toggle: [];
}>();
</script>

<template>
  <button
    type="button"
    data-fold-head
    :aria-expanded="open ? 'true' : 'false'"
    :aria-controls="controls"
    class="focus-halo relative flex min-h-12 w-full min-w-0 cursor-pointer appearance-none items-center gap-3 rounded-[24px] border-0 bg-transparent p-0 text-left text-text [--focus-radius:24px]"
    @click="emit('toggle')"
  >
    <span
      :id="titleId"
      class="min-w-0 flex-none [font-family:var(--font-display)] text-[22px] leading-[1.3] [font-weight:var(--font-weight-display)]"
    >{{ title }}</span>
    <span
      v-show="!open"
      data-fold-summary
      class="ml-auto flex min-w-0 text-[15px] leading-[1.4] font-extrabold text-text-muted"
    >
      <UiCutText :text="summary"><span class="sr-only">, </span><span>{{ summary }}</span></UiCutText>
    </span>
    <span
      aria-hidden="true"
      class="flex size-10 flex-none items-center justify-center rounded-full bg-control shadow-[0_4px_0_-1px_var(--color-control-lip)]"
      :class="open && 'ml-auto'"
    >
      <UiIcon
        name="expand_more"
        :class="open && 'rotate-180'"
      />
    </span>
  </button>
</template>
