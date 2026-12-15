<script lang="ts" setup>
// The Landing's footer (frame 19a, spec #456): the 32px wordmark before the kit's footer links, and "winnies v{version}"
// with nothing after it. The container hands it the version, so a component test renders it without the Nuxt app. It rises in as
// it scrolls into view (#650, `useLandingEntrance`).
defineProps<{
  /** The app's version, from package.json. */
  version: string;
}>();
</script>

<template>
  <AppFooter
    :version
    data-entrance="rise"
  >
    <span
      role="img"
      aria-label="winnies"
      class="flex pb-1.5"
    >
      <WordmarkLetters :size="32" />
    </span>
  </AppFooter>
</template>
