<script setup lang="ts">
import type { Language } from "#shared/constants";
import { overlayCompleteLine } from "~/utils/overlay-card";

// The Complete banner over the Overlay's corner card (#450, #184 § 5; the handoff's `complete-banner`, frames 18e and
// 18f, drawn on OverlayFrame.dc.html's corner): "Complete!" in the 60px display face on Butter with the trophy, 24px
// above the card and centred on it. Under it "Every Challenge Won · {won} / {n} won", which the corner's banner of the
// prototype does not have and #184 asks for: its type is the sidebar banner's line (docs/design-deviations.md). The page
// puts it in the card's `#above` slot while the card shows the resting Complete. It is no live region, like the stamp:
// the Overlay announces nothing (spec #432).
//
// C04: it wobbles (`v-loop="'wobble'"`) for as long as it shows; C03 drops it in (`m.bannerDrop` on `data-complete-banner`,
// played by the card). Under reduced motion it stands still.

const props = defineProps<{
  /** The language its words are in: the card's (#545) */
  language: Language;
  /** The Won Challenges: all of the Winnie's */
  won: number;
  /** The Winnie's Challenges */
  total: number;
}>();

const vLoop = useLoopDirective();
const t = useTranslateIn(() => props.language);
</script>

<template>
  <div class="pointer-events-none absolute right-0 bottom-[calc(100%+24px)] left-0 flex justify-center">
    <div
      data-complete-banner
      class="origin-bottom"
    >
      <div
        v-loop="'wobble'"
        class="flex items-center gap-4 rounded-[50px] bg-complete py-2 pr-10 pl-7 whitespace-nowrap text-on-accent [box-shadow:0_0_0_5px_var(--color-keyline),0_11px_0_1px_var(--color-complete-lip),0_26px_40px_rgba(0,0,0,.4)]"
      >
        <UiIcon
          name="emoji_events"
          fill
          style="font-size: 64px"
        />
        <span class="flex flex-col">
          <span class="font-display text-(length:--overlay-banner-size)/[1.3] [font-weight:var(--font-weight-display)]">{{ t("overlay.complete.title") }}</span>
          <span class="font-body text-[19px]/[1.35] font-extrabold">{{ overlayCompleteLine(t, props.won, props.total) }}</span>
        </span>
      </div>
    </div>
  </div>
</template>
