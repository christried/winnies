<!-- app/components/ui/lives.vue -->
<script setup lang="ts">
import { shieldsOf } from "~/utils/lives";

// A Gauntlet's Lives as the kit's `lives` (spec #698, frame 25c, 03-components.md Part 10): one clay shield per Life up
// to 10, the Lives left full in the accent and the lost ones empty wells, then the number ("3 / 5 Lives"). Above 10
// Lives one shield stands for the pool and the number carries it. The last Life turns Cherry: its shield, the number
// and a "Last Life" tag. One image to a screen reader, named "3 of 5 Lives left". The shields are a mask of the kit's
// `--shield-shape`, not the Material `shield`. It only draws.
const props = defineProps<{
  /** The Lives of a Run, 1 to 99. */
  lives: number;
  /** The Lives not yet lost in the Run. */
  left: number;
}>();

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
    class="inline-flex min-h-[34px] items-center gap-2.5 whitespace-nowrap"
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
      class="font-body text-[15px] leading-none [font-weight:var(--font-weight-heavy)]"
      :class="last ? 'text-danger-text' : 'text-text'"
    >
      <template #left>
        <b class="[font-family:var(--font-display)] text-[17px] [font-weight:var(--font-weight-display)]">{{ left }}</b>
      </template>
      <template #lives>
        {{ lives }}
      </template>
    </i18n-t>
    <span
      v-if="last"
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

<style>
/* The kit's shield (`winnies-kit.css`, Gauntlet block): an edge and a fill, each the shield's shape as a mask, the fill
   with the clay's light band on top, and a lip under it. A lost Life is a sunken well with no lip. */
[data-shield] {
  --sh: 22px;
  --sh-fill: var(--color-accent);
  --sh-edge: var(--color-accent-lip);
  --sh-lip: var(--color-accent-lip);
  --shield-shape: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 20 23'%3E%3Cpath d='M10 0.6c2.7 1.6 5.6 2.5 8.6 2.8 .8.1 1.4.8 1.4 1.6v5.6c0 5.6-3.7 10.2-9.3 12.2-.5.2-.9.2-1.4 0C3.7 20.8 0 16.2 0 10.6V5c0-.8.6-1.5 1.4-1.6C4.4 3.1 7.3 2.2 10 .6z'/%3E%3C/svg%3E");

  position: relative;
  display: inline-block;
  flex: none;
  width: var(--sh);
  height: calc(var(--sh) * 1.14);
  filter: drop-shadow(0 2px 0 var(--sh-lip));
}

[data-shield]::before,
[data-shield]::after {
  content: "";
  position: absolute;
  mask: var(--shield-shape) center / 100% 100% no-repeat;
}

[data-shield]::before {
  inset: 0;
  background: var(--sh-edge);
}

[data-shield]::after {
  inset: 12% 13% 15%;
  background: linear-gradient(180deg, rgb(255 255 255 / 0.5) 0 22%, rgb(255 255 255 / 0) 22%), var(--sh-fill);
}

[data-shield="lost"] {
  --sh-edge: var(--color-control-lip);

  filter: none;
}

[data-shield="lost"]::after {
  background: var(--color-surface-sunken);
}

[data-shield="last"] {
  --sh-fill: var(--color-danger);
  --sh-edge: var(--color-danger-text);
  --sh-lip: var(--color-danger-text);
}
</style>
