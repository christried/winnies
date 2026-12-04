<script lang="ts" setup>
import type { ChangelogRelease } from "~/utils/changelog";

// One release card (#465, frame CL-a, #190): the version as its anchor and heading, the Latest chip on the newest, the
// name if it has one, the date as `dd.mm.yy` in a `<time>`, then the notes, passed in as the slot. The Latest card
// carries the grain and the fingerprint (A05). The `actions` slot, at the card's top right, holds the link to the
// release (#466); its items may wrap to a line of their own under the heading.
// The version waves per character on hover (`m.wave`, at most once in 900 ms as the prototype has it); the engine
// plays nothing under reduced motion. The characters are hidden from assistive technology: the heading is named by
// the version as a whole.
const props = defineProps<{
  /** The release, from `changelogReleases`. */
  release: ChangelogRelease;
}>();

const headingId = computed(() => `release-${props.release.version.replaceAll(".", "-")}`);

/** The prototype's pause between two waves of one version. */
const WAVE_GAP_MS = 900;

const m = useWinniesMotion();
const heading = useTemplateRef<HTMLElement>("heading");
let lastWave = Number.NEGATIVE_INFINITY;

/** Waves the version's characters, unless it waved a moment ago. */
function wave() {
  const now = performance.now();
  if (!m.on("resp") || now - lastWave < WAVE_GAP_MS || !heading.value)
    return;
  lastWave = now;
  m.wave(heading.value.querySelectorAll<HTMLElement>("[data-version-char]"), 1.3);
}
</script>

<template>
  <section
    :id="release.version"
    :aria-labelledby="headingId"
    class="relative scroll-mt-7"
  >
    <div class="relative rounded-(--card-radius) bg-surface px-14 pt-11 pb-[54px] shadow-raised-lg max-sm:px-6">
      <span
        v-if="release.latest"
        aria-hidden="true"
        class="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]"
      >
        <span class="absolute inset-0 [background:var(--grain)]" />
        <span class="absolute inset-0 [mask-image:var(--texture-fingerprint-mask)] [background:var(--fingerprint)]" />
      </span>

      <div class="relative flex flex-wrap items-start gap-5">
        <div class="flex min-w-0 flex-1 flex-col gap-1.5">
          <div class="flex flex-wrap items-center gap-[18px]">
            <h2
              :id="headingId"
              ref="heading"
              :aria-label="release.version"
              class="m-0 flex cursor-default [font-family:var(--font-display)] text-[64px] leading-[1.2] [font-weight:var(--font-weight-display)] max-sm:text-[48px]"
              @mouseenter="wave()"
            >
              <span
                v-for="(char, index) in release.version"
                :key="index"
                data-version-char
                aria-hidden="true"
                class="inline-block origin-bottom"
              >{{ char }}</span>
            </h2>
            <span
              v-if="release.latest"
              class="flex h-[38px] -rotate-3 items-center gap-[7px] rounded-[19px] bg-accent pr-4 pl-[11px] text-[15px] leading-none [font-weight:var(--font-weight-heavy)] whitespace-nowrap text-on-accent shadow-[0_4px_0_-1px_var(--color-accent-lip)]"
            >
              <UiIcon name="new_releases" fill />Latest
            </span>
          </div>
          <div class="flex flex-wrap items-center gap-3">
            <template v-if="release.name">
              <span class="[font-family:var(--font-display)] text-[22px] leading-[1.45] [font-weight:var(--font-weight-display)]">{{ release.name }}</span>
              <span aria-hidden="true" class="size-1.5 rounded-full bg-text-muted" />
            </template>
            <time :datetime="release.date.iso" class="flex items-center gap-1.5 text-[17px] leading-[1.4] [font-weight:var(--font-weight-heavy)] text-text-muted">
              <UiIcon name="calendar_today" size="sm" />{{ release.date.label }}
            </time>
          </div>
        </div>
        <slot name="actions" />
      </div>

      <ChangelogNotes class="mt-[30px]">
        <slot />
      </ChangelogNotes>
    </div>
  </section>
</template>
