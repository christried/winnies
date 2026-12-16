<script setup lang="ts">
import type { AdminWinnie } from "#shared/utils/admin-winnie";
import type { AdminWinniesView } from "~/utils/admin-list-view";
import { adminWinniesApiQuery, adminWinniesViewChanges, readAdminWinniesView } from "~/utils/admin-list-view";

// The admin panel's door (#584, spec #566): the list of every Winnie across all Owners, a page at a time (#832),
// searched by its name or its Owner's Display name, filtered by Winnie state and Game Mode, and in one of the Profile's
// sorts, all on the server and in the address (#833). The middleware hides the page from everyone but an Admin; the API
// route checks the role itself, and what it refuses is the 404 page here too, as for an Admin whose role was taken away
// while their session still names it.
definePageMeta({
  layout: "admin",
  middleware: "admin",
});

const route = useRoute();
const view = computed(() => readAdminWinniesView(route.query));

const { rows: winnies, paging, error, showPage, showSize, showView } = await useAdminPages<AdminWinnie>(
  "/api/admin/winnies",
  () => adminWinniesApiQuery(view.value),
);

// The search as typed, into the address once the typing pauses
const { search } = useAdminSearch(showView);
if (error.value)
  throw createError(adminPageFailure(error.value.statusCode));

/**
 * Shows the Winnies of other states, another Game Mode or another sort, from page 1.
 * @param changes the parts that change
 */
function showWinnies(changes: Partial<Omit<AdminWinniesView, "search">>) {
  showView(adminWinniesViewChanges(changes));
}
</script>

<template>
  <AdminWinnies
    v-model:search="search"
    :winnies="winnies"
    :states="view.states"
    :mode="view.mode"
    :sort="view.sort"
    :paging="paging"
    @update:states="showWinnies({ states: $event })"
    @update:mode="showWinnies({ mode: $event })"
    @update:sort="showWinnies({ sort: $event })"
    @update:page="showPage"
    @update:size="showSize"
  />
</template>
