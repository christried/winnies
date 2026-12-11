<script setup lang="ts">
// A Gauntlet's total time across all Runs under a row's Run time (spec #698, #735, frame 25d, 03-components.md Part 10
// `gtot`): "Total 3:12:44", small and muted, the time in display digits. The Workspace's rows and the Shared View's
// (#737) carry it; a phone has it on the row's totals line instead. It only draws.
defineProps<{
  /** The total time, as the Total Timer writes it ("3:12:44") */
  time: string;
}>();
</script>

<template>
  <i18n-t
    keypath="workspace.row.timeTotal"
    tag="span"
    scope="global"
    data-time-total
    class="font-body text-[12.5px] leading-none [font-weight:var(--font-weight-strong)] whitespace-nowrap text-text-muted max-sm:hidden"
  >
    <template #time>
      <b class="[font-family:var(--font-display)] [font-weight:var(--font-weight-display)]">{{ time }}</b>
    </template>
  </i18n-t>
</template>
