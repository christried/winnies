<script lang="ts" setup>
import type { AdminPageSize } from "#shared/utils/admin-pages";
import type { AdminPagesState } from "~/utils/admin-list-view";
import { ADMIN_PAGE_SIZES } from "#shared/utils/admin-pages";

// The page controls under one of the admin panel's lists (#832, spec #808 stories 1 to 6): the kit's controls with the
// list's total and the page-size choice of 10, 25 or 50. They show while there is more than one page, and while a size
// above the smallest is chosen, so it can be chosen back with one page. A drawing only: the page holds the page and the
// size, in the address.
const props = defineProps<{
  /** Where the list stands. */
  paging: AdminPagesState;
  /** The controls' accessible name, which says whose pages they are. */
  label: string;
}>();

const emit = defineEmits<{
  /** Another page was asked for. */
  "update:page": [page: number];
  /** Another size was chosen. */
  "update:size": [size: AdminPageSize];
}>();

const shown = computed(() => props.paging.pageCount > 1 || props.paging.size > ADMIN_PAGE_SIZES[0]);
</script>

<template>
  <UiPageControls
    v-if="shown"
    data-admin-pages
    :page="paging.page"
    :page-count="paging.pageCount"
    :total="paging.total"
    :size="paging.size"
    :sizes="ADMIN_PAGE_SIZES"
    :label="label"
    @update:page="emit('update:page', $event)"
    @update:size="emit('update:size', $event as AdminPageSize)"
  />
</template>
