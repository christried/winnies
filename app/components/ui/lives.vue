<!-- app/components/ui/lives.vue -->
<script setup lang="ts">
import { shieldsOf } from "~/utils/lives";

// A Gauntlet's Lives as the kit's `lives` (spec #698, frame 25c, 03-components.md Part 10): one clay shield per Life up
// to 10, the Lives left full in the accent and the lost ones empty wells, then the number ("3 / 5 Lives"). Above 10
// Lives one shield stands for the pool and the number carries it. The last Life turns Cherry: its shield, the number
// and a "Last Life" tag. One image to a screen reader, named "3 of 5 Lives left". The shields are a mask of the kit's
// `--shield-shape`, not the Material `shield`. It only draws. Small, it is the last-Life dialog's line (frame 25f, #735):
// 15px shields, the number at 13px and no tag, the dialog's title saying it.
const props = withDefaults(defineProps<{
  /** The Lives of a Run, 1 to 99. */
  lives: number;
  /** The Lives not yet lost in the Run. */
  left: number;
  /** The kit's `shields--sm`: 15px shields, a 13px number and no "Last Life" tag. */
  small?: boolean;
}>(), { small: false });

const { t } = useI18n();
const shields = computed(() => shieldsOf(props.lives, props.left));
const last = computed(() => props.left === 1);
</script>

<template>
  <span
    role="img"
    data-lives
    :data-left="left"
    :aria-label="t('ui.lives.label', { left, lives }, lives)"
    class="inline-flex items-center gap-2.5 whitespace-nowrap"
    :class="small ? '[--sh:15px]' : 'min-h-[34px]'"
  >
    <span aria-hidden="true" class="inline-flex flex-none items-center gap-1">
      <span
        v-for="(state, index) in shields"
        :key="index"
        :data-shield="state"
      />
    </span>
    <i18n-t
      keypath="ui.lives.count"
      tag="span"
      scope="global"
      :plural="lives"
      aria-hidden="true"
      class="font-body leading-none [font-weight:var(--font-weight-heavy)]"
      :class="[last ? 'text-danger-text' : 'text-text', small ? 'text-[13px]' : 'text-[15px]']"
    >
      <template #left>
        <b class="[font-family:var(--font-display)] [font-weight:var(--font-weight-display)]" :class="small ? 'text-[14px]' : 'text-[17px]'">{{ left }}</b>
      </template>
      <template #lives>
        {{ lives }}
      </template>
    </i18n-t>
    <span
      v-if="last && !small"
      aria-hidden="true"
      class="inline-flex h-[26px] items-center gap-1 rounded-pill bg-danger-surface pr-2.5 pl-[7px] font-body text-[12.5px] leading-none [font-weight:var(--font-weight-heavy)] text-danger-text shadow-[inset_0_0_0_2px_var(--color-danger)]"
    >
      <UiIcon
        name="shield"
        fill
        :weight="600"
        class="text-[15px]!"
      />
      {{ t("ui.lives.lastLife") }}
    </span>
  </span>
</template>
