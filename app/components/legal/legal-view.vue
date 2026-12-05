<script lang="ts" setup>
import type { Language } from "~~/shared/constants";

// The Imprint's and the Privacy Policy's text (#534, spec #518): one card in the Changelog's look, a release card's
// raised surface around its notes' prose, the text marked with its language (#548) for a screen reader and for
// hyphenation. The text carries its own h1. The hand-off has no legal page (docs/design-deviations.md): the h1 is a
// release card's 64px rather than the prose's 92px, both headings are smaller on a phone, and long German words break
// there. Only a drawing: the page passes the rendered content in through the slot, so a story renders it from fixtures.
defineProps<{
  /** The language of the text in the slot. */
  lang: Language;
}>();
</script>

<template>
  <main class="flex justify-center px-6 pt-16 pb-6 max-sm:px-0 max-sm:pt-8">
    <article
      :lang="lang"
      class="box-border w-full max-w-[880px] rounded-(--card-radius) bg-surface px-14 pt-11 pb-[54px] wrap-break-word hyphens-auto shadow-raised-lg max-sm:px-6 [&_h1]:text-[64px] max-sm:[&_h1]:text-[40px] max-sm:[&_h2]:text-[28px]"
    >
      <ChangelogNotes>
        <slot />
      </ChangelogNotes>
    </article>
  </main>
</template>
