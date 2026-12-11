<script setup lang="ts">
// One group of the Overlay settings (#688, frames 29a and 29a-phone; the kit's `set-sec--phone` at every width): its
// heading and one line above, its controls below. Groups stack, each but the first under a 2px line. The group is a
// region named by its heading.
defineProps<{
  /** The group's heading. */
  title: string;
  /** Its one line, under the heading. */
  lead: string;
}>();

defineSlots<{
  /** The group's controls. */
  default?: () => unknown;
}>();

const headingId = useId();
</script>

<template>
  <section
    :aria-labelledby="headingId"
    data-overlay-settings-group
    class="flex flex-col gap-3 py-4.5 [&+&]:[box-shadow:0_-2px_0_var(--color-border)]"
  >
    <div class="flex min-w-0 flex-col gap-1.5">
      <h2 :id="headingId" class="m-0 [font-family:var(--font-display)] text-[22px] leading-[1.3] [font-weight:var(--font-weight-display)] text-text">
        {{ title }}
      </h2>
      <p class="m-0 text-sm leading-normal font-semibold [text-wrap:pretty] text-text-muted">
        {{ lead }}
      </p>
    </div>
    <slot />
  </section>
</template>
