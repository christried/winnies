<script lang="ts" setup>
import type { Language } from "~~/shared/constants";
import type { ChangelogRelease, RailEntry } from "~/utils/changelog";
import { listScrollFor, railEntries } from "~/utils/changelog";

// The Changelog's rail (#466, frame CL-a's `<aside>`), in the page's language: "On this page", the nav "Releases" with a link to What's next?
// and to each release, the one in view marked current (`aria-current="location"`, Bubblegum), then "Found a bug? Tell
// me on GitHub", which opens GitHub's new-issue form in a new tab (#465, #571). From 1024px it sticks 24px under the top
// while the page scrolls; below that it is no rail beside the cards but a plain list of links above them, not sticky
// (the 390px floor, an own build: `docs/design-deviations.md`). Each release is three lines of one height each, version,
// name and date (#571), name and date muted except on the current entry; a line that doesn't fit ends in "…" and
// carries its full words as its title, and the link's text keeps them for a screen reader. A press follows the link's anchor, which the page's address keeps, and the focus stays
// on the link; the page scrolls there smoothly, or jumps under Reduce motion (the Preference or the device's, #571).
const props = defineProps<{
  /** The releases in the page's order. */
  releases: readonly ChangelogRelease[];
  /** The page has a What's next? card, the list's first entry. */
  whatsNext: boolean;
  /** The anchor of the section in view. */
  current?: string | null;
}>();

const { t, locale } = useI18n();
const entries = computed(() => railEntries(props.releases, props.whatsNext, t, locale.value as Language));

/** The disc's colour and lip of an entry that is not current. */
const DISCS: Record<RailEntry["kind"], string> = {
  latest: "bg-accent shadow-[0_3px_0_-1px_var(--color-accent-lip)]",
  release: "bg-pinned shadow-[0_3px_0_-1px_var(--color-pinned-lip)]",
  next: "bg-ready shadow-[0_3px_0_-1px_var(--color-ready-lip)]",
};

// From 1024px the rail is never taller than the window below its sticky top (#607): only the list of releases scrolls,
// "On this page" and "Found a bug?" stay in view. The entry marked current is scrolled into the list's view, by the
// list's own scroll and never the page's: `scrollIntoView` would move the page too.
const list = useTemplateRef<HTMLElement>("list");
watch(() => props.current, () => {
  const el = list.value;
  const entry = el?.querySelector<HTMLElement>("[aria-current]");
  if (!el || !entry)
    return;
  const top = listScrollFor({
    scrollTop: el.scrollTop,
    height: el.clientHeight,
    entryTop: entry.offsetTop - el.offsetTop,
    entryHeight: entry.offsetHeight,
  });
  // Smoothly, or at once under Reduce motion: `main.css` gives the list its `scroll-behavior`.
  if (top !== el.scrollTop)
    el.scrollTo({ top });
}, { flush: "post" });

// Once the page runs, the page scrolls smoothly to an anchor while the rail is on it (`main.css`), and jumps under
// Reduce motion. A page opened at a release's address starts at its top and glides there through the router's scroll
// (#639, `router.options.ts`), whatever this sets.
const scrollsSmoothly = ref(false);
onMounted(() => {
  scrollsSmoothly.value = true;
});
</script>

<template>
  <aside
    aria-labelledby="changelog-rail-title"
    :data-smooth-scroll="scrollsSmoothly || undefined"
    class="z-[5] flex flex-col gap-3 rounded-[44px] bg-surface px-3.5 pt-[22px] pb-[18px] shadow-raised lg:sticky lg:top-6 lg:max-h-[calc(100vh-9rem)]"
  >
    <span id="changelog-rail-title" class="px-3.5 text-sm leading-[1.3] [font-weight:var(--font-weight-heavy)] text-text-muted">{{ $t("changelog.rail.title") }}</span>
    <!-- The list scrolls in itself from 1024px. Its padding, taken back by the margin, keeps an entry's lift, its lip
         and its focus ring inside the scroll area, which would clip them. -->
    <nav
      ref="list"
      data-rail-list
      :aria-label="$t('changelog.rail.releases')"
      class="flex flex-col gap-1.5 lg:-m-2 lg:min-h-0 lg:overflow-y-auto lg:overscroll-contain lg:p-2"
    >
      <a
        v-for="entry in entries"
        :key="entry.anchor"
        :href="`#${entry.anchor}`"
        :aria-current="entry.anchor === current ? 'location' : undefined"
        data-rail-entry
        class="flex h-[76px] items-center gap-3 rounded-[29px] py-1.5 pr-4 pl-2.5 text-text no-underline transition-[transform,background-color] duration-(--dur-fast) ease-out focus-visible:outline-[length:var(--focus-width)] focus-visible:outline-offset-[var(--focus-offset)] focus-visible:outline-focus focus-visible:outline-solid active:translate-y-1 aria-[current]:bg-accent aria-[current]:text-on-accent aria-[current]:shadow-[0_5px_0_-1px_var(--color-accent-lip),inset_0_4px_6px_rgba(255,220,235,.5)] hovering:-translate-y-1"
      >
        <span
          aria-hidden="true"
          class="flex size-[38px] flex-none items-center justify-center rounded-full"
          :class="entry.anchor === current
            ? 'bg-control text-text shadow-[0_3px_0_-1px_var(--color-accent-lip)]'
            : ['text-on-accent', DISCS[entry.kind]]"
        >
          <UiIcon :name="entry.icon" fill />
        </span>
        <span class="flex min-w-0 flex-col gap-px">
          <span
            :title="entry.label"
            class="truncate [font-family:var(--font-display)] text-lg leading-[1.4] [font-weight:var(--font-weight-display)]"
          >{{ entry.label }}</span>
          <span
            v-if="entry.sub"
            :title="entry.sub"
            class="truncate text-[13px] leading-[1.3] [font-weight:var(--font-weight-heavy)]"
            :class="entry.anchor === current ? 'text-on-accent' : 'text-text-muted'"
          >{{ entry.sub }}</span>
          <span
            v-if="entry.date"
            :title="entry.date"
            class="truncate text-[13px] leading-[1.3] [font-weight:var(--font-weight-heavy)]"
            :class="entry.anchor === current ? 'text-on-accent' : 'text-text-muted'"
          >{{ entry.date }}</span>
        </span>
      </a>
    </nav>
    <span aria-hidden="true" class="mx-3.5 my-1.5 h-0 border-t-[3px] border-dashed border-border" />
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
      />{{ $t("changelog.rail.reportBug") }}<UiIcon
        name="open_in_new"
        size="sm"
        class="text-text-muted"
      />
    </NuxtLink>
  </aside>
</template>
