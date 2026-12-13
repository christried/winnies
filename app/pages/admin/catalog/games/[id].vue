<script setup lang="ts">
import type { Review } from "#shared/constants";
import type { AdminGameDetail, AdminWinCondition } from "#shared/utils/admin-catalog";

// A Game's page in the admin panel (spec #654, #703), opened from its row in the list of Games: its Review and its Win
// Conditions' to give, its spellings to look at. Hidden as the rest of the panel: the middleware for everyone but an
// Admin, the API's own guard, and a refused read, or a Game that is not there, is the 404 page. Every write goes to the
// admin API and then reads the Game and the counts again, so the page shows what the server stored, with approving a
// Win Condition approving its Game.
definePageMeta({
  layout: "admin",
  middleware: "admin",
});

const route = useRoute();
const id = computed(() => String(route.params.id));

const { data: game, error, refresh } = await useFetch<AdminGameDetail>(() => `/api/admin/catalog/games/${id.value}`);
if (error.value)
  throw createError(adminPageFailure(error.value.statusCode));

const { data: counts } = useAdminCatalogCounts();

/** The Game's or Win Conditions' ids whose Review is being written. */
const pending = ref<string[]>([]);

/**
 * Writes a Review, then reads the Game and the counts again. A refusal is a toast, and the page stays as it was.
 * @param targetId the Game's or the Win Condition's id, for its controls to wait
 * @param path the admin API's address of it
 * @param review the Review it gets
 */
async function write(targetId: string, path: string, review: Review) {
  if (pending.value.includes(targetId))
    return;
  pending.value = [...pending.value, targetId];
  try {
    await $fetch(path, {
      method: "PATCH",
      body: { review },
    });
    await Promise.all([
      refresh(),
      refreshAdminCatalogCounts(),
    ]);
  }
  catch (failure) {
    toastApiError(failure);
  }
  finally {
    pending.value = pending.value.filter(one => one !== targetId);
  }
}

/**
 * Writes the Game's Review.
 * @param review the Review it gets
 * @returns when it is written and read again
 */
function reviewGame(review: Review) {
  return write(id.value, `/api/admin/catalog/games/${id.value}`, review);
}

/**
 * Writes a Win Condition's Review; approving it approves the Game too.
 * @param winCondition the row's Win Condition
 * @param review the Review it gets
 * @returns when it is written and read again
 */
function reviewWinCondition(winCondition: AdminWinCondition, review: Review) {
  return write(winCondition.id, `/api/admin/catalog/win-conditions/${winCondition.id}`, review);
}
</script>

<template>
  <div class="flex flex-col gap-4">
    <AdminCatalogTabs
      current="games"
      :counts="catalogListCounts(counts)"
      class="px-1"
    />
    <AdminGame
      v-if="game"
      :game
      :pending
      @review-game="reviewGame"
      @review-win-condition="reviewWinCondition"
    />
  </div>
</template>
