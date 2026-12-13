<script lang="ts" setup>
import type { AdminPage } from "~/utils/admin-nav";

// The admin panel's navigation between its pages (#586): the list of Winnies, the list of Owners and the Catalog
// (spec #654, #702), the current one marked, the Catalog with the count of what waits in it. The kit's segmented look
// on links (`admin-segment-links.vue`); the hand-off has no admin panel (`docs/design-deviations.md`).
const props = defineProps<{
  /** The page shown now, or none. */
  current: AdminPage | null;
  /** What waits behind a page, for those that count it: the Catalog's sum (`waitingInCatalog`). */
  counts?: Partial<Record<AdminPage, number>>;
}>();

const { t } = useI18n();
const links = computed(() => ADMIN_PAGES.map(link => ({
  to: link.to,
  label: link.label,
  current: link.page === props.current,
  count: props.counts?.[link.page],
})));
</script>

<template>
  <AdminSegmentLinks :label="t('admin.nav.label')" :links="links" />
</template>
