<script setup lang="ts">
// The Winnie Quota's notice (frame 13d, #172): a Butter box with a clock disc, the server's sentence in bold and when to
// try again. It replaces the Create Winnie form, in the modal and in the welcome (#399). A status: it is announced
// when it appears in place of the form.
defineProps<{
  /** "You can create 10 Winnies per day." */
  message: string;
  /** "Try again in 3 h 12 min.", or null when the server sent no time. */
  retry: string | null;
}>();
</script>

<template>
  <div
    role="status"
    class="flex items-start gap-3.5 rounded-[28px] bg-complete-surface px-5 py-4.5 text-text shadow-[0_4px_0_-2px_var(--color-complete-lip)]"
  >
    <span
      aria-hidden="true"
      class="flex size-10 flex-none items-center justify-center rounded-full bg-complete text-on-accent shadow-[0_3px_0_-1px_var(--color-complete-lip)]"
    >
      <!-- The handoff draws `schedule`; it ships with the nav (#394). Until then the clock is `timer`. -->
      <UiIcon name="timer" fill />
    </span>
    <p class="m-0 min-w-0 text-[17px] leading-[1.45] [font-weight:var(--font-weight-heavy)] [text-wrap:pretty]">
      {{ message }}
      <span v-if="retry" class="[font-weight:var(--font-weight-strong)]">{{ retry }}</span>
    </p>
  </div>
</template>
