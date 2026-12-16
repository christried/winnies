<script lang="ts" setup>
import type { Language } from "#shared/constants";
import type { AdminGenre } from "#shared/utils/genres";

// The Catalog's Genres tab (ADR 0014, spec #808 stories 39 to 43, #836): Winnies' list of Genres in its order, each with
// its English and German names, the line Winnies sorts by and how many Games have it, with Edit and Delete, and Add
// Genre above. A drawing only: the page fetches, asks first and writes. The same card and table as the list of Owners
// (`admin-owners.vue`); the hand-off has no admin panel (`docs/design-deviations.md`).
defineProps<{
  /** Every Genre, in the list's order. */
  genres: readonly AdminGenre[];
}>();

const emit = defineEmits<{
  /** Add Genre was pressed: the page opens the dialog. */
  add: [];
  /** Edit was pressed: the page opens the dialog with the Genre. */
  edit: [genre: AdminGenre];
  /** Delete was pressed: the page asks first. */
  delete: [genre: AdminGenre];
}>();

const { locale } = useI18n();
// The page's language, which Edit and Delete name a Genre in
const language = computed(() => locale.value as Language);

const HEAD = "px-4 py-3 text-left text-xs [font-weight:var(--font-weight-heavy)] whitespace-nowrap text-text-muted";
const CELL = "px-4 py-3.5 align-middle text-sm [font-weight:var(--font-weight-strong)] text-text";
</script>

<template>
  <section
    aria-labelledby="admin-genres-heading"
    class="flex flex-col gap-5 rounded-(--card-radius) bg-surface px-7 py-8 shadow-raised-lg max-sm:px-4"
  >
    <div class="flex flex-wrap items-end justify-between gap-4 px-4">
      <div class="flex min-w-0 flex-1 basis-[320px] flex-col gap-1.5">
        <h1
          id="admin-genres-heading"
          class="m-0 [font-family:var(--font-display)] text-[34px] leading-(--leading-label) [font-weight:var(--font-weight-display)] text-text"
        >
          {{ $t("admin.catalog.genreList.heading") }}
        </h1>
        <p class="m-0 text-sm [font-weight:var(--font-weight-strong)] text-text-muted">
          {{ $t("admin.catalog.genreList.summary") }}
        </p>
      </div>
      <UiButton
        size="sm"
        icon="add"
        @click="emit('add')"
      >
        {{ $t("admin.catalog.genreList.add") }}
      </UiButton>
    </div>

    <p
      v-if="genres.length === 0"
      data-admin-empty
      class="m-0 rounded-[22px] bg-surface-sunken px-5 py-6 text-center text-sm [font-weight:var(--font-weight-strong)] text-text-muted"
    >
      {{ $t("admin.catalog.genreList.empty") }}
    </p>

    <!-- As in the list of Owners: a scroll container the keys reach, for a table wider than the card. -->
    <div
      v-else
      data-admin-scroll
      role="group"
      tabindex="0"
      aria-labelledby="admin-genres-heading"
      class="relative overflow-auto rounded-[22px] focus-halo-outline"
    >
      <table class="w-full min-w-[860px] border-collapse font-body">
        <thead>
          <tr class="border-0 border-b-2 border-solid border-surface-sunken">
            <th scope="col" :class="HEAD">
              {{ $t("admin.catalog.genreList.columns.nameEn") }}
            </th>
            <th scope="col" :class="HEAD">
              {{ $t("admin.catalog.genreList.columns.nameDe") }}
            </th>
            <th scope="col" :class="HEAD">
              {{ $t("admin.catalog.genreList.columns.description") }}
            </th>
            <th
              scope="col"
              class="text-right"
              :class="[HEAD]"
            >
              {{ $t("admin.catalog.genreList.columns.games") }}
            </th>
            <th scope="col" :class="HEAD">
              <span class="sr-only">{{ $t("admin.catalog.genreList.columns.actions") }}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="genre in genres"
            :key="genre.key"
            data-admin-genre
            class="border-0 border-b-2 border-solid border-surface-sunken last:border-b-0"
          >
            <th
              scope="row"
              class="max-w-[200px] text-left [overflow-wrap:anywhere]"
              :class="[CELL]"
            >
              {{ genre.name.en }}
            </th>
            <td class="max-w-[200px] [overflow-wrap:anywhere]" :class="[CELL]">
              {{ genre.name.de }}
            </td>
            <td class="min-w-[320px] [overflow-wrap:anywhere] text-text-muted" :class="[CELL]">
              {{ genre.description }}
            </td>
            <td class="text-right tabular-nums" :class="[CELL]">
              {{ genre.gameCount }}
            </td>
            <td :class="[CELL]">
              <div class="flex justify-end gap-1">
                <UiIconButton
                  icon="edit"
                  size="sm"
                  variant="ghost"
                  :label="$t('admin.catalog.genreList.edit', { name: genre.name[language] })"
                  @click="emit('edit', genre)"
                />
                <UiIconButton
                  icon="delete"
                  size="sm"
                  variant="ghost"
                  :label="$t('admin.catalog.genreList.delete', { name: genre.name[language] })"
                  @click="emit('delete', genre)"
                />
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>
