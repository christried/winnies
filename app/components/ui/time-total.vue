<script setup lang="ts">
// A Gauntlet's total time across all Runs under a Run's time (spec #698, #735, frame 25d, 03-components.md Part 10
// `gtot`): "Total 3:12:44", small and muted, the time in display digits. The Workspace's rows and the Shared View's
// (#737) carry it under a row's Run time; a phone has it on the row's totals line instead. The Gauntlet's Workspace card
// (frame 33a, #801, `gtot--card`) carries it at 14px under the Run's big clock, on a phone too, as the timer named
// "Total Timer": it is then read as a timer is, the spoken time, not the digits. It only draws.
const props = withDefaults(defineProps<{
  /** The total time, as the Total Timer writes it ("3:12:44") */
  time: string;
  /** `row` under a row's Run time, `card` under the Run's big clock on the Workspace's card */
  size?: "row" | "card";
  /** The card's: the timer's name ("Total Timer") */
  label?: string;
  /** The card's: what a screen reader hears of the time ("14 hours 32 minutes, running") */
  spoken?: string;
}>(), { size: "row", label: undefined, spoken: undefined });

const card = computed(() => props.size === "card");
</script>

<template>
  <span
    data-time-total
    :role="card ? 'timer' : undefined"
    :aria-label="card ? label : undefined"
    class="font-body leading-none [font-weight:var(--font-weight-strong)] whitespace-nowrap text-text-muted"
    :class="card ? 'text-sm' : 'text-[12.5px] max-sm:hidden'"
  >
    <i18n-t
      keypath="workspace.row.timeTotal"
      tag="span"
      scope="global"
      :aria-hidden="card ? 'true' : undefined"
    >
      <template #time>
        <b class="[font-family:var(--font-display)] [font-weight:var(--font-weight-display)]">{{ time }}</b>
      </template>
    </i18n-t>
    <span v-if="card" class="sr-only">{{ spoken }}</span>
  </span>
</template>
