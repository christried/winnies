<script lang="ts" setup>
// The error card of frames 16a and 16b (#402, 03-components.md `error-page`, the prototype's `is404` and `is500`
// sections): the 404 with the requested path, and the 500 with its ref and Try again. One drawing for the error page
// (`app/error.vue`) and for a failed load of the Workspace (`app/pages/index.vue`), which shows the 500 in its body.
// Winniebert and the 404's "4·4" are left out until R3b brings him (spec #384, docs/design-deviations.md).
const props = withDefaults(defineProps<{
  /** The 404 (`not-found`) or the 500 (`server`). */
  kind: "not-found" | "server";
  /** The path that was asked for, without its query: the 404's chip, and what Report an issue fills in on the 500. */
  path: string;
  /** The server's ref of a 500; null for an error the browser met on its own. */
  errorRef?: string | null;
  /** Whether an Owner is signed in: the 404's button goes to their Workspace, or to the winnies home. */
  signedIn?: boolean;
  /** Try again is under way. */
  retrying?: boolean;
}>(), {
  errorRef: null,
  signedIn: false,
  retrying: false,
});

defineEmits<{
  /** Try again was pressed. */
  retry: [];
}>();

const notFound = computed(() => props.kind === "not-found");
const reportHref = computed(() => notFound.value
  ? REPORT_ISSUE_URL
  : reportIssueUrl({ ref: props.errorRef, path: props.path }));
</script>

<template>
  <section
    aria-labelledby="error-state-title"
    class="relative flex flex-col items-center gap-4 rounded-(--card-radius) bg-surface px-6 pt-[52px] pb-[52px] text-center shadow-raised-lg sm:px-10"
  >
    <h1
      id="error-state-title"
      class="m-0 [font-family:var(--font-display)] text-[44px] leading-[1.25] [font-weight:var(--font-weight-display)] [text-wrap:balance]"
    >
      {{ notFound ? "This page wandered off." : "Something broke on our side." }}
    </h1>
    <p class="m-0 max-w-[580px] text-lg leading-[1.55] font-medium [text-wrap:pretty] text-text-muted">
      <template v-if="notFound">
        There’s nothing at this address. The link might have a typo.
      </template>
      <template v-else>
        Your Winnies and timers are safe. Give it another try, and if it keeps happening, tell us.
      </template>
    </p>

    <span
      class="flex h-11 max-w-full items-center gap-2 rounded-[22px] bg-surface-sunken pr-[18px] pl-3.5 text-[15px] [font-weight:var(--font-weight-strong)] shadow-well"
    >
      <UiIcon
        :name="notFound ? 'link_off' : 'error'"
        :fill="!notFound"
        size="md"
        :class="notFound ? 'text-gone-text' : 'text-danger-text'"
      />
      <span class="min-w-0 truncate">{{ notFound ? path : serverErrorLabel(errorRef) }}</span>
    </span>

    <div class="mt-2.5 flex flex-wrap justify-center gap-3">
      <UiButton
        v-if="notFound"
        variant="primary"
        icon="arrow_back"
        href="/"
      >
        {{ signedIn ? "Go to your Workspace" : "winnies home" }}
      </UiButton>
      <UiButton
        v-else
        variant="primary"
        icon="refresh"
        :busy="retrying"
        busy-label="Trying again…"
        @click="$emit('retry')"
      >
        Try again
      </UiButton>
      <UiButton
        icon="bug_report"
        :href="reportHref"
        target="_blank"
        rel="noopener"
      >
        Report an issue
      </UiButton>
    </div>
  </section>
</template>
