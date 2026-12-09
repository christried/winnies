<script setup lang="ts">
// The change highlight on a row of the Shared View (B01, #438; 03-components.md `update-highlight`, SharedView.dc.html's
// `data-hl` ring and chip): the gold ring around the row and its one chip, "Won", "Open", "87 → 88", "Started", "Paused" or "New" (#439),
// or the ring alone. Both fade over `--dur-highlight` (3 s) with `m.highlight`; a remount plays it again. Under reduced
// motion, and on the server, nothing is animated: the ring and the chip stay, B01's reduced end state, until the next
// change replaces them. Presentational: the chip's words in, `done` out once the fade has ended.
//
// Around the summary (spec #165, #723; frame 23d) the ring follows the summary card's radius and the chip sits on its top
// edge near the right corner: "Given up" when the Owner gave the Winnie up, "Paused" when they picked it up again.
withDefaults(defineProps<{
  /** The chip's words, or null for the ring alone */
  chip: string | null;
  /** Around a Challenge row, or around the Winnie's summary */
  place?: "row" | "summary";
}>(), { place: "row" });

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
    class="pointer-events-none absolute [box-shadow:0_0_0_5px_var(--color-highlight-gold),0_0_24px_6px_var(--color-highlight-gold)]"
    :class="place === 'row'
      ? '-inset-3 rounded-[42px]'
      : '-inset-3.5 rounded-[calc(var(--card-radius)_+_14px)] max-sm:-inset-2.5 max-sm:rounded-[40px]'"
  />
  <span
    v-if="chip"
    ref="chipEl"
    data-chip
    class="absolute -top-[17px] z-2 flex h-[30px] items-center gap-[5px] rounded-[15px] bg-highlight-gold pr-3 pl-2 font-body text-[14px]/none font-[800] whitespace-nowrap text-(--p-cocoa-900) [box-shadow:0_0_0_3px_var(--color-keyline)]"
    :class="place === 'row'
      ? 'right-[186px]'
      : 'right-10 max-sm:right-[22px]'"
  >
    <UiIcon
      name="bolt"
      size="sm"
      fill
    />{{ chip }}
  </span>
</template>
