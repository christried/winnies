<script lang="ts" setup>
import type { ChangelogRelease } from "~/utils/changelog";

// The Changelog's rail (frame CL-a's `<aside>`): today only "Found a bug? Tell GitHub", which opens GitHub's new-issue
// form in a new tab (#465). #466 adds the releases above it: the list of links, the current one marked, sticky.
defineProps<{
  /** The releases in the page's order, for the list #466 draws. */
  releases: readonly ChangelogRelease[];
  /** The page has a What's next? card, the list's first entry. */
  whatsNext: boolean;
}>();
</script>

<template>
  <aside aria-label="On this page" class="z-[5] flex flex-col gap-3 rounded-[44px] bg-surface px-3.5 pt-[22px] pb-[18px] shadow-raised">
    <NuxtLink
      :to="REPORT_ISSUE_URL"
      external
      target="_blank"
      rel="noopener"
      class="flex min-h-11 items-center gap-2 rounded-[22px] px-3.5 text-[15px] leading-[1.3] [font-weight:var(--font-weight-heavy)] text-text no-underline transition-colors duration-(--dur-fast) ease-out focus-visible:outline-[length:var(--focus-width)] focus-visible:outline-offset-[var(--focus-offset)] focus-visible:outline-focus focus-visible:outline-solid hovering:bg-surface-sunken"
    >
      <UiIcon
        name="bug_report"
        fill
        class="text-text-accent"
      />Found a bug? Tell GitHub<UiIcon
        name="open_in_new"
        size="sm"
        class="text-text-muted"
      />
    </NuxtLink>
  </aside>
</template>
