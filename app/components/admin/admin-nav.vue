<script lang="ts" setup>
import type { AdminPage } from "~/utils/admin-nav";

// The admin panel's navigation between its pages (#586): the list of Winnies and the list of Owners, the current one
// marked. The kit's segmented look (`ui/theme-switch.vue`) on links; the hand-off has no admin panel
// (`docs/design-deviations.md`).
defineProps<{
  /** The page shown now, or none. */
  current: AdminPage | null;
}>();
</script>

<template>
  <nav :aria-label="$t('admin.nav.label')">
    <ul class="m-0 inline-flex list-none gap-1 rounded-pill bg-surface-sunken p-1 shadow-well">
      <li v-for="link in ADMIN_PAGES" :key="link.page">
        <NuxtLink
          :to="link.to"
          :aria-current="link.page === current ? 'page' : undefined"
          class="inline-flex h-[42px] items-center rounded-pill px-4 text-sm leading-none [font-weight:var(--font-weight-heavy)] whitespace-nowrap no-underline focus-visible:outline-[length:var(--focus-width)] focus-visible:outline-offset-1 focus-visible:outline-focus focus-visible:outline-solid"
          :class="link.page === current
            ? 'bg-control text-text shadow-[0_var(--lip-sm)_0_-1px_var(--color-control-lip)]'
            : 'bg-transparent text-text-muted hovering:text-text'"
        >
          {{ $t(link.label) }}
        </NuxtLink>
      </li>
    </ul>
  </nav>
</template>
