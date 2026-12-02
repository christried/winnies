<script lang="ts" setup>
import { formatChallengeDuration, formatDuration } from "~~/shared/utils/timer";

const props = withDefaults(defineProps<{
  /** Elapsed time to render */
  seconds: number;
  /** Challenge Timer only: whether it was ever started; a never-started one reads `00:00` */
  started?: boolean;
  /** Used to generate the purely decorative classes/colors for the dot */
  status?: "idle" | "running" | "won";
  /** Which context this is in - controls size */
  size?: "total" | "challenge";
}>(), {
  started: true,
  status: "idle",
  size: "challenge",
});

// The Total Timer is MM:SS under an hour; a Challenge Timer is 00:00 until started, then H:MM:SS.
const displayedTime = computed(() => props.size === "total"
  ? formatDuration(props.seconds)
  : formatChallengeDuration(props.seconds, props.started));

const computedClasses = computed(() => {
  const statusClass = props.status === "idle"
    ? "opacity-60"
    : "";

  const sizeClasses = props.size === "total"
    ? ""
    : "font-mono text-sm font-medium";

  return `${statusClass} ${sizeClasses}`.trim();
});
</script>

<template>
  <span
    class="whitespace-nowrap tabular-nums"
    :class="computedClasses"
  >
    {{ displayedTime }}
  </span>
</template>
