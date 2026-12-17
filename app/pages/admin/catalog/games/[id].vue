<script setup lang="ts">
import type { Review } from "#shared/constants";
import type { AdminGame, AdminGameDetail, AdminMerged, AdminWinCondition } from "#shared/utils/admin-catalog";
import type { AdminListPage } from "#shared/utils/admin-pages";
import type { Genre } from "#shared/utils/genres";
import type { CatalogChoice } from "~/utils/admin-catalog-merge";
import type { CatalogTarget } from "~/utils/admin-catalog-target";
import type { ExpectedTimeTarget } from "~/utils/admin-expected-time";
import { MAX_SUGGESTIONS } from "#shared/constants";
import { ADMIN_PAGE_SIZES } from "#shared/utils/admin-pages";

// A Game's page in the admin panel (spec #654, #703), opened from its row in the list of Games: its Review and its
// Variants' to give, its spellings to look at. Hidden as the rest of the panel: the middleware for everyone but an
// Admin, the API's own guard, and a refused read, or a Game that is not there, is the 404 page. Every write goes to the
// admin API and then reads the Game and the counts again, so the page shows what the server stored, with approving a
// Variant approving its Game. A name is fixed in a dialog that keeps a refusal under its field (#704), and so is a Variant's Expected time (#706).
// A merge (#707) is held in a dialog that keeps a refusal in its error box; a Game merged away opens the page of the one
// kept. The Game's Genres (spec #655, #711) are set in a dialog that keeps a refusal under its toggles; handing the Game
// back to Winnies is one press. A Variant's Countable (#838) is one press of its switch, and so is handing it back to the
// rule.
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

// The list of Genres (ADR 0014), which names the Game's and gives the dialog its toggles: a failed read names them by
// their keys
const { data: genreList } = useFetch<Genre[]>("/api/admin/catalog/genres", {
  default: () => [],
});

/** The Game's or Variants' ids whose Review is being written. */
const pending = ref<string[]>([]);

/**
 * Writes a Review, then reads the Game and the counts again. A refusal is a toast, and the page stays as it was.
 * @param targetId the Game's or the Variant's id, for its controls to wait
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
 * Writes a Variant's Review; approving it approves the Game too.
 * @param winCondition the row's Variant
 * @param review the Review it gets
 * @returns when it is written and read again
 */
function reviewWinCondition(winCondition: AdminWinCondition, review: Review) {
  return write(winCondition.id, `/api/admin/catalog/win-conditions/${winCondition.id}`, review);
}

const { t } = useI18n();
const nameModal = useTemplateRef("nameModal");
/** What the name dialog fixes: the Game or a Variant (#704). */
const naming = ref<CatalogTarget | null>(null);
/** The name being written. */
const namePending = ref(false);
/** The last refusal of the name, worded, under the dialog's field. */
const nameError = ref<string>();

/**
 * Opens the dialog that fixes a name.
 * @param target the Game or the Variant
 */
async function fixName(target: CatalogTarget) {
  naming.value = target;
  nameError.value = undefined;
  await nextTick();
  nameModal.value?.open();
}

/**
 * Writes a fixed name, or clears it with null, then reads the Game again.
 * @param target the Game or the Variant
 * @param name the name, or null
 */
async function writeName(target: CatalogTarget, name: string | null) {
  await $fetch(catalogAddress(target, "name"), {
    method: "PUT",
    body: { name },
  });
  await refresh();
}

/**
 * Saves the dialog's name and closes it. A refusal, such as a name another Game already reads, stays in the dialog.
 * @param name the name typed, trimmed
 */
async function saveName(name: string) {
  if (!naming.value || namePending.value)
    return;
  namePending.value = true;
  nameError.value = undefined;
  try {
    await writeName(naming.value, name);
    nameModal.value?.close();
  }
  catch (failure) {
    nameError.value = serverFieldError(failure, "name", t) ?? apiErrorMessage(failure, t);
  }
  finally {
    namePending.value = false;
  }
}

/**
 * Clears a fixed name, giving back the majority's. A refusal is a toast.
 * @param target the Game or the Variant
 */
async function clearName(target: CatalogTarget) {
  if (pending.value.includes(target.id))
    return;
  pending.value = [...pending.value, target.id];
  try {
    await writeName(target, null);
  }
  catch (failure) {
    toastApiError(failure);
  }
  finally {
    pending.value = pending.value.filter(one => one !== target.id);
  }
}

const expectedModal = useTemplateRef("expectedModal");
/** What the Expected time dialog sets: a Variant (#706). */
const timing = ref<ExpectedTimeTarget | null>(null);
/** The Expected time being written. */
const timePending = ref(false);
/** The last refusal of the time, worded, under the dialog's fields. */
const timeError = ref<string>();

/**
 * Opens the dialog that sets a Variant's Expected time.
 * @param target the Variant
 */
async function setExpectedTime(target: ExpectedTimeTarget) {
  timing.value = target;
  timeError.value = undefined;
  await nextTick();
  expectedModal.value?.open();
}

/**
 * Writes an Expected time, or removes the Admin's with null, then reads the Game again.
 * @param winConditionId the id of the Variant whose time it is
 * @param seconds the time, or null
 */
async function writeExpectedTime(winConditionId: string, seconds: number | null) {
  await $fetch(`/api/admin/catalog/win-conditions/${winConditionId}/expected-time`, {
    method: "PUT",
    body: { seconds },
  });
  await refresh();
}

/**
 * Saves the dialog's time and closes it. A refusal stays in the dialog.
 * @param seconds the time, whole minutes
 */
async function saveExpectedTime(seconds: number) {
  if (!timing.value || timePending.value)
    return;
  timePending.value = true;
  timeError.value = undefined;
  try {
    await writeExpectedTime(timing.value.id, seconds);
    expectedModal.value?.close();
  }
  catch (failure) {
    timeError.value = serverFieldError(failure, "seconds", t) ?? apiErrorMessage(failure, t);
  }
  finally {
    timePending.value = false;
  }
}

/**
 * Removes the Admin's Expected time, which brings the median back. A refusal is a toast.
 * @param target the Variant
 */
async function removeExpectedTime(target: ExpectedTimeTarget) {
  if (pending.value.includes(target.id))
    return;
  pending.value = [...pending.value, target.id];
  try {
    await writeExpectedTime(target.id, null);
  }
  catch (failure) {
    toastApiError(failure);
  }
  finally {
    pending.value = pending.value.filter(one => one !== target.id);
  }
}

/**
 * Writes a Variant's Countable, or hands it back to the rule with null (#838), then reads the Game again. A refusal is
 * a toast, and the row stays as it was.
 * @param winCondition the row's Variant
 * @param countable the Admin's choice, or null
 */
async function setCountable(winCondition: AdminWinCondition, countable: boolean | null) {
  if (pending.value.includes(winCondition.id))
    return;
  pending.value = [...pending.value, winCondition.id];
  try {
    await $fetch(`/api/admin/catalog/win-conditions/${winCondition.id}/countable`, {
      method: "PUT",
      body: { countable },
    });
    await refresh();
  }
  catch (failure) {
    toastApiError(failure);
  }
  finally {
    pending.value = pending.value.filter(one => one !== winCondition.id);
  }
}

const genresModal = useTemplateRef("genresModal");
/** Whether the Genres dialog is there (#711). */
const choosingGenres = ref(false);
/** The Genres being written. */
const genresPending = ref(false);
/** The last refusal of the Genres, worded, under the dialog's toggles. */
const genresError = ref<string>();

/** Opens the dialog that sets the Game's Genres. */
async function setGenres() {
  choosingGenres.value = true;
  genresError.value = undefined;
  await nextTick();
  genresModal.value?.open();
}

/**
 * Writes the Game's Genres, or hands it back to Winnies with null, then reads the Game again.
 * @param genres one to three Genres' keys, or null
 */
async function writeGenres(genres: string[] | null) {
  await $fetch(`/api/admin/catalog/games/${id.value}/genres`, {
    method: "PUT",
    body: { genres },
  });
  await refresh();
}

/**
 * Saves the dialog's Genres and closes it. A refusal stays in the dialog.
 * @param genres one to three Genres' keys
 */
async function saveGenres(genres: string[]) {
  if (genresPending.value)
    return;
  genresPending.value = true;
  genresError.value = undefined;
  try {
    await writeGenres(genres);
    genresModal.value?.close();
  }
  catch (failure) {
    genresError.value = serverFieldError(failure, "genres", t) ?? apiErrorMessage(failure, t);
  }
  finally {
    genresPending.value = false;
  }
}

/** Hands the Game back to Winnies: no Genres, nobody set them. A refusal is a toast. */
async function handBack() {
  if (pending.value.includes(id.value))
    return;
  pending.value = [...pending.value, id.value];
  try {
    await writeGenres(null);
  }
  catch (failure) {
    toastApiError(failure);
  }
  finally {
    pending.value = pending.value.filter(one => one !== id.value);
  }
}

const mergeModal = useTemplateRef("mergeModal");
/** What the merge dialog merges away: the Game or a Variant (#707). */
const merging = ref<CatalogTarget | null>(null);
/** The merge being written. */
const mergePending = ref(false);
/** The last merge's refusal or failure, worded, in the dialog's error box. */
const mergeError = ref<string>();

/**
 * Opens the dialog that merges the Game or a Variant into another.
 * @param target the one merged away
 */
async function merge(target: CatalogTarget) {
  merging.value = target;
  mergeError.value = undefined;
  await nextTick();
  mergeModal.value?.open();
}

/**
 * What the one merged away can be merged into, for what the Admin typed: the other Games the Catalog's search finds,
 * the most played first, or the Game's other Variants with a name.
 * @param text what is typed in the dialog's field
 * @param signal aborts a search no longer wanted
 * @returns at most `MAX_SUGGESTIONS` choices
 */
async function mergeChoices(text: string, signal: AbortSignal): Promise<CatalogChoice[]> {
  const target = merging.value;
  if (!target || !game.value)
    return [];
  if (target.kind === "win-condition")
    return winConditionChoices(game.value.winConditions, target.id, text);

  const found = await $fetch<AdminListPage<AdminGame>>("/api/admin/catalog/games", {
    query: {
      review: "all",
      text,
      size: Math.max(...ADMIN_PAGE_SIZES),
    },
    signal,
  });
  return found.rows
    .filter(row => row.id !== target.id)
    .slice(0, MAX_SUGGESTIONS)
    .map(({ id, name }) => ({ id, name }));
}

/**
 * Merges the dialog's Game or Variant into the one held for, then closes it: a Game merged away opens the kept
 * one's page, a Variant reads the Game again. A refusal stays in the dialog.
 * @param into the one kept
 */
async function confirmMerge(into: CatalogChoice) {
  const target = merging.value;
  if (!target || mergePending.value)
    return;
  mergePending.value = true;
  mergeError.value = undefined;
  let merged: AdminMerged;
  try {
    merged = await $fetch<AdminMerged>(catalogAddress(target, "merge"), {
      method: "POST",
      body: { into: into.id },
    });
  }
  catch (failure) {
    mergeError.value = apiErrorMessage(failure, t);
    return;
  }
  finally {
    mergePending.value = false;
  }
  mergeModal.value?.close();
  useToast().success(t("admin.catalog.merge.merged", { name: target.name, into: merged.name }));
  await Promise.all([
    target.kind === "game"
      ? navigateTo(`/admin/catalog/games/${merged.id}`)
      : refresh(),
    refreshAdminCatalogCounts(),
  ]);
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
      :genre-list
      :pending
      @review-game="reviewGame"
      @review-win-condition="reviewWinCondition"
      @fix-name="fixName"
      @clear-name="clearName"
      @set-expected-time="setExpectedTime"
      @remove-expected-time="removeExpectedTime"
      @set-countable="setCountable"
      @merge="merge"
      @set-genres="setGenres"
      @hand-back="handBack"
    />
    <AdminGenresModal
      v-if="choosingGenres && game"
      ref="genresModal"
      :name="game.name"
      :list="genreList"
      :genres="game.genres"
      :pending="genresPending"
      :error="genresError"
      @save="saveGenres"
      @closed="choosingGenres = false"
    />
    <AdminFixNameModal
      v-if="naming"
      ref="nameModal"
      :name="naming.name"
      :pending="namePending"
      :error="nameError"
      @save="saveName"
      @closed="naming = null"
    />
    <AdminExpectedTimeModal
      v-if="timing"
      ref="expectedModal"
      :name="timing.name"
      :seconds="timing.seconds"
      :countable="timing.countable"
      :pending="timePending"
      :error="timeError"
      @save="saveExpectedTime"
      @closed="timing = null"
    />
    <AdminMergeModal
      v-if="merging"
      ref="mergeModal"
      :kind="merging.kind"
      :name="merging.name"
      :choices="mergeChoices"
      :pending="mergePending"
      :error="mergeError"
      @confirm="confirmMerge"
      @closed="merging = null"
    />
  </div>
</template>
