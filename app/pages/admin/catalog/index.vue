<script setup lang="ts">
import type { Review } from "#shared/constants";
import type { AdminGame, GameFilter } from "#shared/utils/admin-catalog";

// The Catalog's list of Games (spec #654 stories 7 to 13, #702): Unreviewed at first, filtered, searched, a part at a
// time, and the Review an Admin gives each with one click. Hidden as the rest of the panel: the middleware for everyone
// but an Admin, the API's own guard, and a refused read is the 404 page here too.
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

const { rows: games, more, loadingMore, error, showMore, update } = await useAdminParts<AdminGame>(
  "/api/admin/catalog/games",
  () => ({ review: filter.value, text: searched.value }),
);
if (error.value)
  throw createError(adminPageFailure(error.value.statusCode));

const { data: counts } = useAdminCatalogCounts();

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
      :counts="{ games: counts?.unreviewedGames }"
      class="px-1"
    />
    <AdminGames
      v-model:filter="filter"
      v-model:search="search"
      :games="games"
      :more="more"
      :loading-more="loadingMore"
      :pending="pending"
      @review="setReview"
      @more="showMore"
    />
  </div>
</template>
