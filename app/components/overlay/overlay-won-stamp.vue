<script setup lang="ts">
import type { Language } from "#shared/constants";

// The WON! stamp over the Overlay's corner card (#449; the handoff's `won-stamp`, frame 18d, drawn on
// OverlayFrame.dc.html's corner): "WON!" in the 72px display face on Matcha, turned 8° to the left, with "WON · {game}"
// under it on one line, cut with an ellipsis. It sits in the middle of the box it is put in, the card's `#over` slot.
// Presentational: the page mounts it while the paging's state function shows a stamp, and unmounts it once it has left.
// It is no live region, where the prototype's is a `status`: the Overlay announces nothing (spec #432).
//
// B05: it stamps in when it mounts (`m.stampIn`) and leaves when `leaving` turns true (`m.stampOut`). Under reduced
// motion it fades in, the Overlay's calm variant, and is simply gone when it is unmounted. Its place and turn are one
// `transform`, the recipes' last frame, so the recipes' own transforms replace it and do not add to it.

const props = withDefaults(defineProps<{
  /** The language its words are in: the card's (#545) */
  language: Language;
  /** The Won Challenge's game */
  game: string;
  /** The stamp's time is over: it leaves */
  leaving?: boolean;
}>(), {
  leaving: false,
});

const m = useWinniesMotion();
const t = useTranslateIn(() => props.language);
const stamp = useTemplateRef<HTMLElement>("stamp");

onMounted(() => {
  m.stampIn(stamp.value);
});

watch(() => props.leaving, (leaving) => {
  if (leaving)
    void m.stampOut(stamp.value);
});
</script>

<template>
  <div
    ref="stamp"
    data-won-stamp
    class="pointer-events-none absolute top-1/2 left-1/2 z-70 box-border flex w-max max-w-[620px] [transform:translate(-50%,-50%)_rotate(-8deg)] flex-col items-center rounded-[38px] bg-won px-11 pt-3 pb-5 text-on-accent [box-shadow:0_0_0_5px_var(--color-keyline),0_11px_0_1px_var(--color-won-lip),0_30px_44px_rgba(0,0,0,.45)]"
  >
    <span class="flex items-center gap-3 font-display text-(length:--overlay-stamp-size)/[1.3] [font-weight:var(--font-weight-display)]">
      <UiIcon
        name="check_circle"
        fill
        style="font-size: 76px"
      />{{ t("overlay.stamp.title") }}
    </span>
    <span class="max-w-full truncate font-display text-[28px]/[1.4] [font-weight:var(--font-weight-display)]">{{ t("overlay.stamp.game", { game }) }}</span>
  </div>
</template>
