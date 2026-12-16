<script setup lang="ts">
import type { Review } from "#shared/constants";
import type { AdminGame, GameFilter } from "#shared/utils/admin-catalog";
import type { GenreSortingResult, GenreSortingState } from "#shared/utils/genre-sorting";
import type { Genre } from "#shared/utils/genres";

// The Catalog's list of Games (spec #654 stories 7 to 13, #702): Unreviewed at first, filtered, searched, a part at a
// time, and the Review an Admin gives each with one click. Above it, Sort into Genres (spec #655, #712). Hidden as the
// rest of the panel: the middleware for everyone but an Admin, the API's own guard, and a refused read is the 404 page
// here too.
definePageMeta({
  layout: "admin",
  middleware: "admin",
});

const filter = ref<GameFilter>("unreviewed");
const search = ref("");
// The search the list is asked for: what was typed, once the typing pauses
const searched = ref("");
let typing: ReturnType<typeof setTimeout> | undefined;
watch(search, (text) => {
  clearTimeout(typing);
  typing = setTimeout(() => searched.value = text, 250);
});
onBeforeUnmount(() => clearTimeout(typing));

const { rows: games, more, loadingMore, error, showMore, update, refresh } = await useAdminParts<AdminGame>(
  "/api/admin/catalog/games",
  () => ({ review: filter.value, text: searched.value }),
);
if (error.value)
  throw createError(adminPageFailure(error.value.statusCode));

const { data: counts } = useAdminCatalogCounts();

// The list of Genres (ADR 0014), which names each Game's: a failed read names them by their keys
const { data: genreList } = useFetch<Genre[]>("/api/catalog/genres", {
  default: () => [],
});

// Sort into Genres: a failed read shows no sorting, as a failed count shows none
const { data: sortingState, refresh: refreshSortingState } = useFetch<GenreSortingState>("/api/admin/catalog/genre-sorting");
const sorting = ref(false);
const sorted = ref<GenreSortingResult>();

/**
 * One press of Sort into Genres: its counts under the button, then the list and how many are left read again, as the
 * press changed Genres. A refusal is a toast.
 */
async function sortIntoGenres() {
  if (sorting.value)
    return;
  sorting.value = true;
  try {
    sorted.value = await $fetch<GenreSortingResult>("/api/admin/catalog/genre-sorting", { method: "POST" });
    await Promise.all([
      refresh(),
      refreshSortingState(),
    ]);
  }
  catch (failure) {
    toastApiError(failure);
  }
  finally {
    sorting.value = false;
  }
}

/** The Games whose Review is being written. */
const pending = ref<string[]>([]);

/**
 * Writes a Game's Review, and shows it in its row once the server has: the row stays where it is until the list is
 * read again. A refusal is a toast, and the row stays as it was.
 * @param game whose Review it is
 * @param review the Review it gets
 */
async function setReview(game: AdminGame, review: Review) {
  if (pending.value.includes(game.id))
    return;
  pending.value = [...pending.value, game.id];
  try {
    const updated = await $fetch<Pick<AdminGame, "id" | "review">>(`/api/admin/catalog/games/${game.id}`, {
      method: "PATCH",
      body: { review },
    });
    update(updated.id, { review: updated.review });
    await refreshAdminCatalogCounts();
  }
  catch (failure) {
    toastApiError(failure);
  }
  finally {
    pending.value = pending.value.filter(id => id !== game.id);
  }
}
</script>

<template>
  <div class="flex flex-col gap-4">
    <AdminCatalogTabs
      current="games"
      :counts="catalogListCounts(counts)"
      class="px-1"
    />
    <AdminGenreSorting
      v-if="sortingState"
      :state="sortingState"
      :sorting="sorting"
      :result="sorted"
      @sort="sortIntoGenres"
    />
    <AdminGames
      v-model:filter="filter"
      v-model:search="search"
      :games="games"
      :genre-list="genreList"
      :more="more"
      :loading-more="loadingMore"
      :pending="pending"
      @review="setReview"
      @more="showMore"
    />
  </div>
</template>
