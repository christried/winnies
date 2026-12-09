<script setup lang="ts">
// The change highlight in the Workspace (#671; phone/notes/phone-part4.md `update-highlight`, Workspace form; frames 04c
// and 04c-phone): B01 for a change that came from another device, in the Workspace's clay look. A 3 px gold ring with an
// 18 px glow, 7 px outside a row (6 px on a phone) and 8 px outside the summary (6 px on a phone); on a row, an upright
// Butter pill with its lip and the `devices` icon, on the row's top edge left of the Challenge Timer (58 px from the
// right on a phone). The summary has no chip. Both fade over `--dur-highlight` with `m.highlight`, as on the Shared View
// (`SharedHighlight`); a remount plays it again. Under reduced motion, and on the server, nothing is animated: the ring
// and the chip stay until the next change replaces them. Presentational: the chip's words in, `done` out once the fade
// has ended.
withDefaults(defineProps<{
  /** The chip's words, or null for the ring alone */
  chip?: string | null;
  /** Around a Challenge row, or around the Winnie's summary */
  place?: "row" | "summary";
}>(), {
  chip: null,
  place: "row",
});

const emit = defineEmits<{
  /** The fade has ended: the highlight can go */
  done: [];
}>();

const m = useWinniesMotion();
const ring = useTemplateRef<HTMLElement>("ring");
const chipEl = useTemplateRef<HTMLElement>("chipEl");

onMounted(() => {
  const fade = m.highlight(ring.value);
  m.highlight(chipEl.value);
  // No fade under reduced motion: the highlight stays. A fade cut short (reduced motion switched on) leaves it too.
  fade?.finished.then(() => emit("done"), () => {});
});
</script>

<template>
  <span
    ref="ring"
    data-highlight
    aria-hidden="true"
    class="pointer-events-none absolute z-1 [box-shadow:0_0_0_3px_var(--color-highlight-gold),0_0_18px_4px_color-mix(in_srgb,var(--color-highlight-gold)_55%,transparent)]"
    :class="place === 'row'
      ? '-inset-[7px] rounded-[calc(var(--row-radius)_+_7px)] max-sm:-inset-1.5 max-sm:rounded-[calc(var(--row-radius)_+_6px)]'
      : '-inset-2 rounded-[calc(var(--card-radius)_+_8px)] max-sm:-inset-1.5 max-sm:rounded-[calc(var(--card-radius)_+_6px)]'"
  />
  <span
    v-if="chip && place === 'row'"
    ref="chipEl"
    data-chip
    class="pointer-events-none absolute -top-[17px] right-[170px] z-3 inline-flex h-[30px] items-center gap-1.5 rounded-round bg-complete pr-3 pl-[9px] font-body text-[13px]/none font-[800] whitespace-nowrap text-on-accent shadow-[0_4px_0_-1px_var(--color-complete-lip)] max-sm:-top-4 max-sm:right-[58px]"
  >
    <UiIcon
      name="devices"
      size="sm"
      fill
    />{{ chip }}
  </span>
</template>
