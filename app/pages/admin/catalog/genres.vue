<script setup lang="ts">
import type { Language } from "#shared/constants";
import type { GenreBody } from "#shared/schemas/genre";
import type { AdminGenre } from "#shared/utils/genres";

// The Catalog's Genres tab (ADR 0014, spec #808 stories 39 to 45, #836): Winnies' list of Genres, which an Admin adds
// to, renames, describes and deletes from, a delete asked first. Hidden as the rest of the panel: the middleware for
// everyone but an Admin, the API's own guard, and a refused read is the 404 page here too.
definePageMeta({
  layout: "admin",
  middleware: "admin",
});

const { data, error, refresh } = await useFetch<AdminGenre[]>("/api/admin/catalog/genres");
if (error.value)
  throw createError(adminPageFailure(error.value.statusCode));
const genres = computed(() => data.value ?? []);

const { data: counts } = useAdminCatalogCounts();
const { t, locale } = useI18n();

/**
 * A Genre's name in the Admin's language, which the confirm and the toast name it by.
 * @param genre a Genre of the list
 * @returns its English or German name
 */
function nameOf(genre: AdminGenre): string {
  return genre.name[locale.value as Language];
}

/**
 * A list that is not as the Admin sees it: a Genre deleted meanwhile, by another Admin, or a delete of the list's last
 * Genre, which it keeps. A toast says so, the dialog closes and the list is read again.
 * @param failure what the write threw
 * @param close closes the dialog
 * @returns true when that is what happened
 */
async function listChanged(failure: unknown, close: () => void): Promise<boolean> {
  const code = apiErrorCode(failure);
  if (code !== "genre-not-found" && code !== "last-genre")
    return false;
  toastApiError(failure);
  close();
  await refresh();
  return true;
}

const editModal = useTemplateRef("editModal");
// The Genre the dialog edits; none adds one. Kept while the dialog plays its leave.
const editing = ref<AdminGenre | null>(null);
const saving = ref(false);
const fieldErrors = ref<Partial<Record<keyof GenreBody, string>>>({});
const refusal = ref<string>();

/**
 * Opens the dialog to add a Genre, or to rename and describe one.
 * @param genre the Genre to edit; none adds one
 */
async function openEdit(genre: AdminGenre | null) {
  editing.value = genre;
  fieldErrors.value = {};
  refusal.value = undefined;
  await nextTick();
  editModal.value?.open();
}

/**
 * Adds or saves the Genre the dialog shows, once the fields are as the API takes them, and shows it in the list once the
 * server has. A refusal shows in the dialog, which keeps what was typed.
 * @param body what was typed
 */
async function save(body: GenreBody) {
  if (saving.value)
    return;
  fieldErrors.value = genreFormProblems(t, body);
  refusal.value = undefined;
  if (Object.keys(fieldErrors.value).length > 0)
    return;

  const genre = editing.value;
  saving.value = true;
  try {
    const saved = await $fetch<AdminGenre>(genre
      ? `/api/admin/catalog/genres/${genre.key}`
      : "/api/admin/catalog/genres", {
      method: genre ? "PUT" : "POST",
      body,
    });
    data.value = genre
      ? genres.value.map(one => one.key === saved.key
          ? saved
          : one)
      : [...genres.value, saved];
    editModal.value?.close();
  }
  catch (failure) {
    if (await listChanged(failure, () => editModal.value?.close()))
      return;
    fieldErrors.value = Object.fromEntries((["nameEn", "nameDe", "description"] as const)
      .map(field => [field, serverFieldError(failure, field, t) ?? undefined])
      .filter(([, message]) => message));
    if (Object.keys(fieldErrors.value).length === 0)
      refusal.value = apiErrorMessage(failure, t);
  }
  finally {
    saving.value = false;
  }
}

const deleteModal = useTemplateRef("deleteModal");
// The Genre the confirm asks about; kept while the confirm plays its leave after the delete.
const deleting = ref<AdminGenre | null>(null);
const deletePending = ref(false);
const deleteFailed = ref(false);

/**
 * Opens the confirm that names the Genre and how many Games lose it.
 * @param genre the Genre the delete button was pressed for
 */
function askDelete(genre: AdminGenre) {
  deleting.value = genre;
  deleteFailed.value = false;
  deleteModal.value?.open();
}

/** Deletes the Genre the confirm names. A failure removes nothing and offers Try again; a refusal closes the confirm. */
async function confirmDelete() {
  const genre = deleting.value;
  if (!genre || deletePending.value)
    return;

  deletePending.value = true;
  deleteFailed.value = false;
  try {
    await $fetch(`/api/admin/catalog/genres/${genre.key}`, { method: "DELETE" });
  }
  catch (failure) {
    if (!await listChanged(failure, () => deleteModal.value?.close()))
      deleteFailed.value = true;
    return;
  }
  finally {
    deletePending.value = false;
  }
  data.value = genres.value.filter(one => one.key !== genre.key);
  deleteModal.value?.close();
  useToast().success(t("admin.catalog.deleteGenre.deleted", {
    name: nameOf(genre),
  }));
}
</script>

<template>
  <div class="flex flex-col gap-4">
    <AdminCatalogTabs
      current="genres"
      :counts="catalogListCounts(counts)"
      class="px-1"
    />
    <AdminGenreTable
      :genres="genres"
      @add="openEdit(null)"
      @edit="openEdit"
      @delete="askDelete"
    />
    <AdminEditGenreModal
      ref="editModal"
      :genre="editing"
      :pending="saving"
      :errors="fieldErrors"
      :error="refusal"
      @save="save"
    />
    <AdminDeleteGenreModal
      ref="deleteModal"
      :name="deleting ? nameOf(deleting) : ''"
      :game-count="deleting?.gameCount ?? 0"
      :pending="deletePending"
      :failed="deleteFailed"
      @confirm="confirmDelete"
    />
  </div>
</template>
