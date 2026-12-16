<script lang="ts" setup>
import type { MessageKey } from "~/utils/translate";

// The admin panel's segmented links (#586, spec #654): the kit's segmented look (`ui/theme-switch.vue`) on links, the
// current one raised. The nav between the panel's pages draws it, and the Catalog's switch between its lists, so both
// switch alike. A link may carry a count of what waits behind it, read out as text in the link's name.
/** One link of the row. */
interface SegmentLink {
  /** Where it leads. */
  to: string;
  /** Its word, which is its accessible name with the count. */
  label: MessageKey;
  /** Marked as the page shown now. */
  current: boolean;
  /** What waits behind it; none or 0 shows nothing. */
  count?: number;
}

defineProps<{
  /** The nav's accessible name. */
  label: string;
  /** The links, in their order. */
  links: readonly SegmentLink[];
}>();
</script>

<template>
  <nav :aria-label="label">
    <ul class="m-0 inline-flex max-w-full list-none flex-wrap gap-1 rounded-[25px] bg-surface-sunken p-1 shadow-well">
      <li v-for="link in links" :key="link.to">
        <NuxtLink
          :to="link.to"
          :aria-current="link.current ? 'page' : undefined"
          :aria-label="link.count ? $t('admin.nav.waiting', { label: $t(link.label), count: link.count }) : undefined"
          class="focus-halo relative inline-flex h-[42px] items-center gap-2 rounded-pill px-4 text-sm leading-none [font-weight:var(--font-weight-heavy)] whitespace-nowrap no-underline"
          :class="link.current
            ? 'bg-control text-text shadow-[0_var(--lip-sm)_0_-1px_var(--color-control-lip)]'
            : 'bg-transparent text-text-muted hovering:text-text'"
        >
          {{ $t(link.label) }}
          <span
            v-if="link.count"
            aria-hidden="true"
            data-admin-count
            class="inline-flex h-6 min-w-6 items-center justify-center rounded-pill bg-accent px-2 text-xs text-on-accent tabular-nums"
          >{{ link.count }}</span>
        </NuxtLink>
      </li>
    </ul>
  </nav>
</template>
