<script setup lang="ts">
// One group of the Winnie settings (#727), the hand-off's `settings-group` (`phone-part7.md`, frames 20a and 13a). Each
// group folds on its own (#797), folded whenever the dialog opens (the dialog mounts its body anew each time): its
// heading is the fold's head (`UiFoldHead`), with a one-line summary of the group's state while folded. Open, its one
// line and an optional status sit on the left, 220px wide, its settings on the right, 32px apart. Groups stack, each but
// the first under a 2px line, 24px above and below. The columns need the room of the 800px dialog: where the groups have
// less, as on a phone, the parts stack. The group is a region named by its heading.
defineProps<{
  /** The group's heading. */
  title: string;
  /** Its one line, under the heading. */
  description: string;
  /** What the group holds, in one line, shown while it is folded. */
  summary: string;
}>();

defineSlots<{
  /** A status pill under the line, e.g. the Discord notifications' Configured. */
  status?: () => unknown;
  /** The group's settings. */
  default: () => unknown;
}>();

const headingId = useId();
const bodyId = useId();
const open = ref(false);
</script>

<template>
  <section
    :aria-labelledby="headingId"
    data-settings-group
    :data-open="open ? '' : undefined"
    class="flex flex-col border-t-2 border-border py-5 first:border-t-0"
  >
    <h3 class="m-0">
      <UiFoldHead
        :title="title"
        :summary="summary"
        :open="open"
        :controls="bodyId"
        :title-id="headingId"
        @toggle="open = !open"
      />
    </h3>
    <div
      v-show="open"
      :id="bodyId"
      class="grid gap-x-8 gap-y-4 pt-3 @min-[600px]:grid-cols-[220px_minmax(0,1fr)]"
    >
      <div class="flex min-w-0 flex-col items-start gap-2">
        <p class="m-0 text-sm leading-normal font-semibold [text-wrap:pretty] text-text-muted">
          {{ description }}
        </p>
        <slot name="status" />
      </div>
      <div class="flex min-w-0 flex-col gap-3.5">
        <slot />
      </div>
    </div>
  </section>
</template>
