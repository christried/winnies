<script setup lang="ts">
// One group of the Winnie settings (#727), the hand-off's `settings-group` (`phone-part7.md`, frames 20a and 13a): its
// heading, one line and an optional status on the left, 220px wide, its settings on the right, 32px apart. Groups stack,
// each but the first under a 2px line, 24px above and below. The columns need the room of the 800px Winnie settings
// dialog: where the groups have less, as in Create Winnie's 520px dialog and on a phone, the parts stack. A later group
// (Players, #682) is added the same way. The group is a region named by its heading.
defineProps<{
  /** The group's heading. */
  title: string;
  /** Its one line, under the heading. */
  description: string;
}>();

defineSlots<{
  /** A status pill under the line, e.g. the Discord notifications' Configured. */
  status?: () => unknown;
  /** The group's settings. */
  default: () => unknown;
}>();

const headingId = useId();
</script>

<template>
  <section
    :aria-labelledby="headingId"
    class="grid gap-x-8 gap-y-4 border-t-2 border-border py-6 first:border-t-0 @min-[600px]:grid-cols-[220px_minmax(0,1fr)]"
  >
    <div class="flex min-w-0 flex-col items-start gap-2">
      <h3 :id="headingId" class="m-0 [font-family:var(--font-display)] text-[22px] leading-[1.3] [font-weight:var(--font-weight-display)] text-text">
        {{ title }}
      </h3>
      <p class="m-0 text-sm leading-normal font-semibold [text-wrap:pretty] text-text-muted">
        {{ description }}
      </p>
      <slot name="status" />
    </div>
    <div class="flex min-w-0 flex-col gap-3.5">
      <slot />
    </div>
  </section>
</template>
