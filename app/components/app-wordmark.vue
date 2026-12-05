<script lang="ts" setup>
// The nav's wordmark (#394, 03-components.md `wordmark`, the prototype's header): "winnies" at 30px as a link home,
// drawn by `WordmarkLetters` (#511), which drops its letters in on a page load and then runs the wave through them. No
// version badge (#497): the footer's version is the one marker. Home is the Landing for the person on the page (#533):
// `/home` for an Owner, `/` for a visitor.
defineProps<{
  /** When navigating to "/" from a pre-rendered page we need a reload to get user session data. */
  needReload?: boolean;
}>();

const home = useLandingPath();
</script>

<template>
  <div class="flex flex-none items-center gap-2.5">
    <NuxtLink
      :to="home"
      :external="needReload"
      :aria-label="$t('nav.wordmarkHome')"
      class="flex items-baseline rounded-[14px] pb-1 no-underline focus-visible:outline-[length:var(--focus-width)] focus-visible:outline-offset-[var(--focus-offset)] focus-visible:outline-focus focus-visible:outline-solid"
    >
      <WordmarkLetters
        :size="30"
        drop
      />
    </NuxtLink>
  </div>
</template>
