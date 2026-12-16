<script setup lang="ts">
import type { PageFill } from "~/utils/overlay-paging";

// The Overlay card's page dots (#448, the handoff's `page-dots`, drawn on OverlayFrame.dc.html's corner, which wins over
// the reference CSS): a 14px dot per page, the page on show a 48px pill whose fill grows over its 10 s (B04). The card
// shows them only for more than one page. Decorative (`aria-hidden`): the corner card has no "1 / 2". Presentational:
// how far the fill stands and how long it has left come from the paging's state function, through the card.
//
// Motion: the fill is `m.dotFill`; when the page on show changes, the new active dot pops (B04, the prototype's
// `m.pop(dot, 1.4)`). Without motion the fill rests where `fill.from` puts it.

const props = withDefaults(defineProps<{
  /** How many pages, more than 1 */
  pages: number;
  /** The page on show, from 0 */
  page: number;
  /** How the active dot fills; null shows it full */
  fill?: PageFill | null;
}>(), {
  fill: null,
});

const m = useWinniesMotion();
const root = useTemplateRef<HTMLElement>("root");

const activeDot = () => root.value?.querySelector<HTMLElement>("[data-dot-active]") ?? null;
const fillLayer = () => root.value?.querySelector<HTMLElement>("[data-dot-fill]") ?? null;

/** Starts the active dot's fill from where it stands. */
function playFill() {
  if (props.fill)
    m.dotFill(fillLayer(), props.fill.from, props.fill.ms);
}

onMounted(playFill);

watch(() => [props.page, props.fill] as const, async ([page], [oldPage]) => {
  await nextTick();
  if (page !== oldPage)
    m.pop(activeDot(), 1.4);
  playFill();
});
</script>

<template>
  <div
    ref="root"
    data-page-dots
    aria-hidden="true"
    class="flex h-5 items-center justify-center gap-2.5"
  >
    <span
      v-for="index in pages"
      :key="index"
      :data-dot="index - 1"
      :data-dot-active="index - 1 === page ? '' : undefined"
      class="relative h-3.5 overflow-hidden rounded-[7px] bg-(--ov-dot)"
      :class="index - 1 === page ? 'w-12' : 'w-3.5'"
    >
      <span
        v-if="index - 1 === page"
        data-dot-fill
        class="absolute inset-0 origin-left rounded-[7px] bg-(--ov-ink)"
        :style="{ transform: `scaleX(${fill?.from ?? 1})` }"
      />
    </span>
  </div>
</template>
