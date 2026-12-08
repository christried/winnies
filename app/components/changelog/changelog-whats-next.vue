<script lang="ts" setup>
// What's next? (#465, frame CL-a, #190): the sunken section card above the releases, with the Sky disc. Its notes are
// `content/whats-next/<language>.md` in the reader's language (#641), passed in as the slot; without the file the page draws no card.
</script>

<template>
  <section
    id="whats-next"
    aria-labelledby="whats-next-title"
    class="relative scroll-mt-7"
  >
    <div class="relative rounded-(--card-radius) bg-surface-sunken px-[52px] pt-[38px] pb-11 shadow-well max-sm:px-6">
      <div class="relative flex items-center gap-5">
        <span aria-hidden="true" class="flex size-[66px] flex-none items-center justify-center rounded-full bg-ready text-on-accent shadow-[0_6px_0_-1px_var(--color-ready-lip),inset_0_4px_6px_rgba(255,255,255,.55)]">
          <UiIcon
            name="explore"
            fill
            size="xl"
          />
        </span>
        <h2 id="whats-next-title" class="m-0 [font-family:var(--font-display)] text-[40px] leading-[1.3] [font-weight:var(--font-weight-display)] text-balance">
          {{ $t("changelog.whatsNext.title") }}
        </h2>
      </div>
      <ChangelogNotes class="mt-[22px]">
        <slot />
      </ChangelogNotes>
    </div>
  </section>
</template>
