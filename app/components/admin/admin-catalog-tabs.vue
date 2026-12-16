<script lang="ts" setup>
import type { CatalogList } from "~/utils/admin-catalog";

// The Catalog page's switch between its lists (spec #654, #702): the Games, the Time checks and the Genres (#836), each
// with its count of what waits, as the nav switches the panel's pages (`admin-segment-links.vue`).
const props = defineProps<{
  /** The list shown now. */
  current: CatalogList;
  /** What waits in each list; one not given shows no count. */
  counts?: Partial<Record<CatalogList, number>>;
}>();

const { t } = useI18n();
const links = computed(() => CATALOG_LISTS.map(link => ({
  to: link.to,
  label: link.label,
  current: link.list === props.current,
  count: props.counts?.[link.list],
})));
</script>

<template>
  <AdminSegmentLinks :label="t('admin.catalog.lists')" :links="links" />
</template>
