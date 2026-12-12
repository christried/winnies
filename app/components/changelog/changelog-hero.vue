<script lang="ts" setup>
// The Changelog's hero (#465, frame CL-a): the page's one h1 and its pitch, page copy and not markdown (#190), without
// CL-a's "Release notes" chip (#560, docs/design-deviations.md), and Winniebert at 230px as the button "Boop Winniebert"
// (#468, S02). He rests in Ready, not in CL-a's Cheer ("Yay"), so that a boop shows Cheer as an answer, under reduced
// motion too (docs/design-deviations.md). Below 768px he stands under the text, centred, so that the boop stays
// reachable on a phone (#466).
</script>

<template>
  <section aria-labelledby="changelog-title" class="relative mx-auto box-border grid w-full max-w-[1220px] grid-cols-[minmax(0,1fr)_auto] items-end gap-10 px-6 pt-16 pb-10 max-md:grid-cols-1">
    <div class="flex min-w-0 flex-col gap-[18px]">
      <h1
        id="changelog-title"
        data-entrance="drop"
        class="m-0 [font-family:var(--font-display)] text-[92px] leading-[1.15] [font-weight:var(--font-weight-display)] tracking-[-0.01em] max-sm:text-[56px]"
      >
        {{ $t("changelog.hero.title") }}
      </h1>
      <p data-entrance="rise" class="m-0 max-w-[620px] text-[21px] leading-[1.55] [font-weight:var(--font-weight-body)] text-pretty text-text-muted">
        {{ $t("changelog.hero.line") }}
      </p>
    </div>
    <div
      data-changelog-winniebert
      data-entrance="arrive"
      class="me-6 flex-none max-md:me-0 max-md:justify-self-center"
    >
      <UiWinniebertButton mood="ready" :size="230" />
    </div>
  </section>
</template>
