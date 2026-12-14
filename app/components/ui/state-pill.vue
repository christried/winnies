<!-- app/components/ui/state-pill.vue -->
<script setup lang="ts">
import type { Language } from "#shared/constants";
import type { StatePillVariant } from "~/utils/state-pill";
import { STATE_PILLS } from "~/utils/state-pill";

// The handoff's `state-pill` (03-components.md): one pill that says a state with a colour, an icon and a word, so no
// state reads by colour alone (07-accessibility.md). The size is the Shared View prototype's, which wins over the
// reference CSS (34px and `--text-sm`, not 28px and `--text-xs`). It is a label, not a control and not a live region:
// it has no hover, press or focus. Since 1.1.1 (#499) the Overlay's offline chip draws it, and since 1.7 a Given up Winnie's
// summary (spec #165): Mist with its 2px ring and no lip, since it stands still. A Winnie card of the Profile on a phone
// (#675, frame 21a-phone) draws its small form for each Winnie state.
const props = withDefaults(defineProps<{
  /** Which state: its colour, icon and word. */
  variant: StatePillVariant;
  /** The language of its word; the page's when not given. The Overlay's offline chip speaks its Owner's (#545). */
  language?: Language;
  /** `sm`: a Winnie card's pill on a phone (frame 21a-phone), 30px high with 13px words. */
  size?: "md" | "sm";
}>(), {
  language: undefined,
  size: "md",
});

const { locale } = useI18n();
const t = useTranslateIn(() => props.language ?? locale.value as Language);
const pill = computed(() => STATE_PILLS[props.variant]);

// The colours of each variant, tokens only: light, dark and the dialects come with them. The Winnie states are frame
// 21a-phone's: Running Pink, Complete Butter, Paused and Not started sunken, Not started muted.
// In Minimal (spec #653, the kit's `chip--*`) each pill carries a 1px line in its edge colour.
const VARIANT_CLASSES = {
  "offline": "bg-offline-surface text-offline-text",
  "not-started": "bg-surface-sunken text-text-muted minimal:shadow-[inset_0_0_0_1px_var(--color-border)]",
  "running": "bg-accent text-on-accent minimal:shadow-[inset_0_0_0_1px_var(--color-accent-lip)]",
  "paused": "bg-surface-sunken text-text minimal:shadow-[inset_0_0_0_1px_var(--color-border)]",
  "given-up": "bg-gone-surface text-gone-text shadow-[inset_0_0_0_2px_var(--color-gone-border)] minimal:shadow-[inset_0_0_0_1px_var(--color-gone-border)]",
  "complete": "bg-complete text-on-accent minimal:shadow-[inset_0_0_0_1px_var(--color-complete-lip)]",
} as const satisfies Record<StatePillVariant, string>;

const SIZE_CLASSES = {
  md: "h-[34px] gap-1.5 pr-[15px] pl-2.5 text-sm",
  sm: "h-[30px] gap-1.5 px-3 text-[13px]",
} as const;
</script>

<template>
  <span
    :data-state="variant"
    class="inline-flex flex-none items-center rounded-pill font-body leading-none [font-weight:var(--font-weight-heavy)] whitespace-nowrap"
    :class="[VARIANT_CLASSES[variant], SIZE_CLASSES[size]]"
  >
    <UiIcon
      :name="pill.icon"
      size="sm"
      fill
      :weight="600"
    />
    {{ t(pill.word) }}
  </span>
</template>
