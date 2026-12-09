<!-- app/components/ui/state-pill.vue -->
<script setup lang="ts">
import type { Language } from "#shared/constants";
import type { StatePillVariant } from "~/utils/state-pill";
import { STATE_PILLS } from "~/utils/state-pill";

// The handoff's `state-pill` (03-components.md): one pill that says a state with a colour, an icon and a word, so no
// state reads by colour alone (07-accessibility.md). The size is the Shared View prototype's, which wins over the
// reference CSS (34px and `--text-sm`, not 28px and `--text-xs`). It is a label, not a control and not a live region:
// it has no hover, press or focus. Since 1.1.1 (#499) the Overlay's offline chip draws it, and since 1.7 a Given up Winnie's
// summary (spec #165): Mist with its 2px ring and no lip, since it stands still.
const props = defineProps<{
  /** Which state: its colour, icon and word. */
  variant: StatePillVariant;
  /** The language of its word; the page's when not given. The Overlay's offline chip speaks its Owner's (#545). */
  language?: Language;
}>();

const { locale } = useI18n();
const t = useTranslateIn(() => props.language ?? locale.value as Language);
const pill = computed(() => STATE_PILLS[props.variant]);

// The colours of each variant, tokens only: light, dark and the dialects come with them.
const VARIANT_CLASSES = {
  "offline": "bg-offline-surface text-offline-text",
  "given-up": "bg-gone-surface text-gone-text shadow-[inset_0_0_0_2px_var(--color-gone-border)]",
} as const satisfies Record<StatePillVariant, string>;
</script>

<template>
  <span
    :data-state="variant"
    class="inline-flex h-[34px] flex-none items-center gap-1.5 rounded-pill pr-[15px] pl-2.5 font-body text-sm leading-none [font-weight:var(--font-weight-heavy)] whitespace-nowrap"
    :class="VARIANT_CLASSES[variant]"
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
