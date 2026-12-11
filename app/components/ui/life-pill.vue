<!-- app/components/ui/life-pill.vue -->
<script setup lang="ts">
import type { Language } from "#shared/constants";
import { MAX_PILL_SHIELDS, shieldsOf } from "~/utils/lives";

// A row's own Lives in a Gauntlet with Lives Per Challenge (spec #698, #735, frame 25d, 03-components.md Part 10 "Row"):
// the kit's `lifepill`, a sunken pill with up to 5 small shields and the number ("2 / 3"); above 5 Lives one shield and
// the number ("6 / 8"). On its last Life it turns Cherry: one Cherry shield and "Last Life". One image to a screen
// reader, named "2 of 3 Lives left". The shields are `UiLives`'s. It only draws.
const props = withDefaults(defineProps<{
  /** The Lives each Challenge has in a Run, 1 to 99. */
  lives: number;
  /** This Challenge's Lives not yet lost in the Run. */
  left: number;
  /** The language of its words; the page's when not given. The Overlay's rows speak their Owner's (#545). */
  language?: Language;
}>(), {
  language: undefined,
});

const { locale } = useI18n();
const t = useTranslateIn(() => props.language ?? locale.value as Language);
const last = computed(() => props.left === 1);
const shields = computed(() => last.value
  ? ["last" as const]
  : shieldsOf(props.lives, props.left, MAX_PILL_SHIELDS));
</script>

<template>
  <span
    role="img"
    data-life-pill
    :data-left="left"
    :aria-label="t('ui.lives.label', { left, lives }, lives)"
    class="inline-flex h-[34px] flex-none items-center gap-[7px] rounded-pill pr-3 pl-2.5 [font-family:var(--font-display)] text-[15px] leading-none [font-weight:var(--font-weight-display)] whitespace-nowrap [--sh:15px]"
    :class="last
      ? 'bg-danger-surface text-danger-text shadow-[inset_0_0_0_2px_var(--color-danger)]'
      : 'bg-surface-sunken text-text shadow-well'"
  >
    <span aria-hidden="true" class="inline-flex flex-none items-center gap-[3px]">
      <span
        v-for="(state, index) in shields"
        :key="index"
        :data-shield="state"
      />
    </span>
    <span
      v-if="last"
      aria-hidden="true"
      class="font-body text-[12.5px] [font-weight:var(--font-weight-heavy)]"
    >{{ t("ui.lives.lastLife") }}</span>
    <span v-else aria-hidden="true">{{ t("ui.lives.short", { left, lives }) }}</span>
  </span>
</template>
