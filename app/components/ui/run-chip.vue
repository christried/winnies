<script setup lang="ts">
// The Run chip (spec #698, #736, frame 25c, 03-components.md Part 10 `run-chip`): a clay chip button with `history`,
// "Run N" and a chevron, on the control colour with its lip; it opens Runs. 34px high, with a 44px target on a phone.
// Its accessible name says what it opens: "Run 4. Open Runs".
defineProps<{
  /** "Run 4" */
  text: string;
  /** "Run 4. Open Runs" */
  label: string;
}>();

const emit = defineEmits<{
  /** Pressed. */
  click: [];
}>();
</script>

<template>
  <button
    type="button"
    data-run-chip
    :aria-label="label"
    class="relative inline-flex h-[34px] flex-none cursor-pointer items-center gap-1.5 rounded-pill border-0 bg-control pr-2.5 pl-2.5 font-body text-sm leading-none [font-weight:var(--font-weight-heavy)] whitespace-nowrap text-text shadow-[0_4px_0_-1px_var(--color-control-lip)] [transition:translate_var(--dur-hover)_var(--ease-hover)] before:absolute before:-inset-x-0 before:-inset-y-[5px] before:content-[''] hover:-translate-y-px hover:bg-control-hover focus-visible:outline-[length:var(--focus-width)] focus-visible:outline-offset-[var(--focus-offset)] focus-visible:outline-focus focus-visible:outline-solid active:translate-y-0.5 active:shadow-none sm:before:hidden"
    @click="emit('click')"
  >
    <UiIcon
      name="history"
      size="sm"
      fill
      :weight="600"
    />
    {{ text }}
    <UiIcon
      name="chevron_right"
      size="sm"
      :weight="600"
      class="-ml-0.5 opacity-70"
    />
  </button>
</template>
