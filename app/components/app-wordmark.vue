<script lang="ts" setup>
// The nav's wordmark (#394, 03-components.md `wordmark`, the prototype's header): "winnies" at 30px as a link home,
// drawn by `WordmarkLetters` (#511), which drops its letters in on a page load and then runs the wave through them. No
// version badge (#497): the footer's version is the one marker. Home is the Landing for the person on the page (#533):
// `/home` for an Owner, `/` for a visitor.
//
// In Minimal (spec #653, the kit's `wm-min`) it is live text: "winnies" in the Look's font at 600, upright, in the ink
// colour, with no drop and no wave, 26px on a desktop and 21px on a phone, where the nav's zoom does not apply to it.
defineProps<{
  /** When navigating to "/" from a pre-rendered page we need a reload to get user session data. */
  needReload?: boolean;
}>();

const home = useLandingPath();
const look = useLook();
</script>

<template>
  <div class="flex flex-none items-center gap-2.5 minimal:[zoom:1]">
    <NuxtLink
      :to="home"
      :external="needReload"
      :aria-label="$t('nav.wordmarkHome')"
      class="flex items-baseline rounded-[14px] pb-1 no-underline focus-halo-outline minimal:items-center minimal:rounded-[10px] minimal:pb-0"
    >
      <span
        v-if="look === 'minimal'"
        data-wordmark-min
        class="[font-family:var(--font-display)] text-[26px] leading-none font-semibold tracking-[-.03em] text-text max-sm:text-[21px]"
      >winnies</span>
      <WordmarkLetters
        v-else
        :size="30"
        drop
      />
    </NuxtLink>
  </div>
</template>
