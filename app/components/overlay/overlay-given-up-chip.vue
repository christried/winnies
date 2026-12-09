<script setup lang="ts">
import type { Language } from "#shared/constants";

// The Overlay's Given up chip (spec #165, #723; frame 23e, `phone-part5.md` `overlay-card`): while the Winnie is Given
// up, the card's header says so in words, for a stream where the Total well's flag alone is too small. Mist with its
// 3px Mist ring and no lip (it stands still), the `flag` and "Given up" at 20px, as tall as the won-count pill beside
// it. It scale-pops in with the offline chip's recipe (`m.pop`); under reduced motion it appears without the pop.
// Picked up again, it simply leaves.
const props = defineProps<{
  /** The language its word is in: the card's (#545) */
  language: Language;
}>();

const m = useWinniesMotion();
const t = useTranslateIn(() => props.language);
const chip = useTemplateRef<HTMLElement>("chip");

onMounted(() => {
  m.pop(chip.value);
});
</script>

<template>
  <span
    ref="chip"
    data-given-up-chip
    data-state="given-up"
    class="inline-flex h-11 flex-none items-center gap-1.5 rounded-pill bg-gone-surface px-3 font-body text-[20px] leading-none [font-weight:var(--font-weight-heavy)] whitespace-nowrap text-gone-text shadow-[inset_0_0_0_3px_var(--color-gone-border)]"
  >
    <UiIcon
      name="flag"
      fill
      :weight="600"
      style="font-size: 24px"
    />{{ t("common.givenUp") }}
  </span>
</template>
