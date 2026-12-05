<script lang="ts" setup>
// The footer (#394, 03-components.md `site-footer`, the prototype's footer): Home, the four links and the version, with no
// "beta" (spec #384). Report an issue moved here from the nav and the GitHub link went (#497): a plain link like the
// others, to the new-issue page in a new tab. The Imprint and the Privacy Policy are Winnies' own pages (#534), opened in
// the same tab. Home comes first (#533) and leads to the Landing for the person on the page. Every link goes to a page that exists, so none is left out. The layout hands it the version, so a
// story renders it without the Nuxt app.
defineProps<{
  /** The app's version. */
  version: string;
}>();

const home = useLandingPath();

const LINK = "text-text no-underline hover:text-text-accent hover:underline focus-visible:outline-[length:var(--focus-width)] focus-visible:outline-offset-[var(--focus-offset)] focus-visible:outline-focus focus-visible:outline-solid rounded-xs";
</script>

<template>
  <footer class="px-6 pt-[22px] pb-[30px]">
    <nav
      :aria-label="$t('footer.label')"
      class="flex flex-wrap items-center gap-x-[26px] gap-y-2 border-t-2 border-page-pattern pt-[18px] text-sm [font-weight:var(--font-weight-strong)] text-text-muted"
    >
      <!-- Before the links: the Landing's 32px wordmark (frame 19a). -->
      <slot />
      <NuxtLink :to="home" :class="LINK">
        {{ $t("footer.home") }}
      </NuxtLink>
      <NuxtLink to="/imprint" :class="LINK">
        {{ $t("footer.imprint") }}
      </NuxtLink>
      <NuxtLink to="/privacy" :class="LINK">
        {{ $t("footer.privacy") }}
      </NuxtLink>
      <NuxtLink to="/changelog" :class="LINK">
        {{ $t("footer.changelog") }}
      </NuxtLink>
      <NuxtLink
        :to="REPORT_ISSUE_URL"
        :class="LINK"
        external
        rel="noopener"
        target="_blank"
      >
        {{ $t("footer.reportIssue") }}
      </NuxtLink>
      <span class="ms-auto text-[13px] [font-weight:var(--font-weight-heavy)]">{{ $t("footer.version", { version }) }}</span>
    </nav>
  </footer>
</template>
