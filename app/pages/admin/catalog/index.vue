<script setup lang="ts">
import type { Review } from "#shared/constants";
import type { AdminGame, AdminGenres, AdminNameFix, GameFilter } from "#shared/utils/admin-catalog";
import type { GenreSortingResult, GenreSortingState } from "#shared/utils/genre-sorting";
import type { Genre } from "#shared/utils/genres";
import { GAME_FILTERS } from "#shared/utils/admin-catalog";
import { readQueryText } from "~/utils/admin-list-view";

// The Catalog's list of Games (spec #654 stories 7 to 13, #702): Unreviewed at first, filtered, searched, a page at a
// time (#832), the filter, the search and the page in the address, and the Review an Admin gives each with one click.
// Above it, Sort into Genres (spec #655, #712). A Game's name and Genres are set from its row (#837), with the same
// writes and refusals as on its page: the name in a field in the row, the Genres in the page's dialog. Hidden as the rest of the panel: the middleware for everyone but an
// Admin, the API's own guard, and a refused read is the 404 page here too.
definePageMeta({
  layout: "admin",
  middleware: "admin",
});

// The filter and the search the list is asked for, as the address has them; Unreviewed and none are left out of it.
const FILTER_KEY = "filter";
const SEARCH_KEY = "search";
const route = useRoute();
const filter = computed<GameFilter>(() => {
  const named = readQueryText(route.query[FILTER_KEY]);
  return (GAME_FILTERS as readonly string[]).includes(named ?? "")
    ? named as GameFilter
    : "unreviewed";
});
const searched = computed(() => readQueryText(route.query[SEARCH_KEY]) ?? "");

const { rows: games, paging, error, showPage, showSize, showView, update, refresh } = await useAdminPages<AdminGame>(
  "/api/admin/catalog/games",
  () => ({ review: filter.value, text: searched.value }),
);

/**
 * Filters the list, from page 1.
 * @param next the filter chosen
 */
function showFilter(next: GameFilter) {
  showView({
    [FILTER_KEY]: next === "unreviewed"
      ? undefined
      : next,
  });
}

// The search as typed: into the address once the typing pauses, over its entry, from page 1. An address changed
// otherwise, by Back, brings its search into the field.
const search = ref(searched.value);
// The search last written into the address from here, so its arrival there leaves the field as it is typed now
let written = searched.value;
let typing: ReturnType<typeof setTimeout> | undefined;
watch(search, (text) => {
  clearTimeout(typing);
  typing = setTimeout(() => {
    if (text === written)
      return;
    written = text;
    showView({
      [SEARCH_KEY]: text === ""
        ? undefined
        : text,
    }, "replace");
  }, 250);
});
watch(searched, (text) => {
  if (text === written)
    return;
  clearTimeout(typing);
  written = text;
  search.value = text;
});
onBeforeUnmount(() => clearTimeout(typing));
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

const { t } = useI18n();
/** The id of the Game whose name is being fixed in its row. */
const naming = ref<string>();
/** The fixed name being written. */
const namePending = ref(false);
/** The last refusal of the name, worded, under the row's field. */
const nameError = ref<string>();

/**
 * Opens the field that fixes a Game's name in its row.
 * @param game the row's Game
 */
function fixName(game: AdminGame) {
  naming.value = game.id;
  nameError.value = undefined;
}

/** Closes the row's field, keeping the name. */
function cancelName() {
  if (namePending.value)
    return;
  naming.value = undefined;
  nameError.value = undefined;
}

/**
 * Writes the name fixed in the row, as the Game's page does (#704), shows it there and closes the field. A refusal,
 * such as a name that leads to another Game, stays under the field.
 * @param game the row's Game
 * @param name the name typed, trimmed
 */
async function saveName(game: AdminGame, name: string) {
  if (namePending.value)
    return;
  namePending.value = true;
  nameError.value = undefined;
  try {
    const fixed = await $fetch<AdminNameFix>(`/api/admin/catalog/games/${game.id}/name`, {
      method: "PUT",
      body: { name },
    });
    update(fixed.id, { name: fixed.name });
    naming.value = undefined;
  }
  catch (failure) {
    nameError.value = serverFieldError(failure, "name", t) ?? apiErrorMessage(failure, t);
  }
  finally {
    namePending.value = false;
  }
}

const genresModal = useTemplateRef("genresModal");
/** The Game whose Genres the dialog sets (#711, #837). */
const choosingGenres = ref<AdminGame | null>(null);
/** The Genres being written. */
const genresPending = ref(false);
/** The last refusal of the Genres, worded, under the dialog's toggles. */
const genresError = ref<string>();

/**
 * Opens the dialog that sets a Game's Genres.
 * @param game the row's Game
 */
async function setGenres(game: AdminGame) {
  choosingGenres.value = game;
  genresError.value = undefined;
  await nextTick();
  genresModal.value?.open();
}

/**
 * Writes the dialog's Genres as the Game's page does, an Admin's from then on, shows them in the row and closes it.
 * How many Games wait to be sorted is read again, as an Approved Game may have had none. A refusal stays in the dialog.
 * @param genres one to three Genres' keys
 */
async function saveGenres(genres: string[]) {
  const game = choosingGenres.value;
  if (!game || genresPending.value)
    return;
  genresPending.value = true;
  genresError.value = undefined;
  try {
    const set = await $fetch<AdminGenres>(`/api/admin/catalog/games/${game.id}/genres`, {
      method: "PUT",
      body: { genres },
    });
    update(set.id, { genres: set.genres, fitsNoGenre: false });
    genresModal.value?.close();
    await refreshSortingState();
  }
  catch (failure) {
    genresError.value = serverFieldError(failure, "genres", t) ?? apiErrorMessage(failure, t);
  }
  finally {
    genresPending.value = false;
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
      v-model:search="search"
      :filter="filter"
      :games="games"
      :genre-list="genreList"
      :paging="paging"
      :pending="pending"
      :naming="naming"
      :name-pending="namePending"
      :name-error="nameError"
      @update:filter="showFilter"
      @review="setReview"
      @update:page="showPage"
      @update:size="showSize"
      @fix-name="fixName"
      @save-name="saveName"
      @cancel-name="cancelName"
      @set-genres="setGenres"
    />
    <AdminGenresModal
      v-if="choosingGenres"
      ref="genresModal"
      :name="choosingGenres.name"
      :list="genreList"
      :genres="choosingGenres.genres"
      :pending="genresPending"
      :error="genresError"
      @save="saveGenres"
      @closed="choosingGenres = null"
    />
  </div>
</template>
