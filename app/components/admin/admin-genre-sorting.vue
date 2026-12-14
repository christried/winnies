<script lang="ts" setup>
import type { GenreSortingResult, GenreSortingState } from "#shared/utils/genre-sorting";
import { GENRE_SORTING_PER_PRESS } from "#shared/utils/genre-sorting";

// Sort into Genres on the Catalog's page (spec #655 stories 1 to 7, #712): how many Approved Games Winnies may sort, the
// button, and after a press how many were sorted, fit no Genre, failed and are left. Without a key for Claude the button
// is off and says why. A drawing only: the page asks the server and sorts. Built from the panel's own card, heading and
// buttons; the hand-off has no admin panel (`docs/design-deviations.md`).
defineProps<{
  /** How many Games Winnies may sort, and whether it can. */
  state: GenreSortingState;
  /** A press is on its way. */
  sorting?: boolean;
  /** What the last press did, once it did. */
  result?: GenreSortingResult;
}>();

const emit = defineEmits<{
  /** Sort into Genres was pressed. */
  sort: [];
}>();

const SUMMARY = "m-0 text-sm [font-weight:var(--font-weight-strong)] text-text-muted";
</script>

<template>
  <section
    aria-labelledby="admin-genre-sorting-heading"
    data-admin-genre-sorting
    class="flex flex-col gap-3 rounded-(--card-radius) bg-surface px-7 py-6 shadow-raised-lg max-sm:px-4"
  >
    <div class="flex flex-wrap items-center gap-4 px-4">
      <div class="flex min-w-[240px] flex-1 flex-col gap-1">
        <h2
          id="admin-genre-sorting-heading"
          class="m-0 text-lg [font-weight:var(--font-weight-heavy)] text-text"
        >
          {{ $t("admin.catalog.genreSorting.heading") }}
        </h2>
        <p :class="SUMMARY">
          {{ $t("admin.catalog.genreSorting.summary", { max: GENRE_SORTING_PER_PRESS }) }}
        </p>
        <p data-admin-games-to-sort :class="SUMMARY">
          {{ $t("admin.catalog.genreSorting.gamesToSort", { count: state.gamesToSort }, state.gamesToSort) }}
        </p>
      </div>
      <UiButton
        size="sm"
        variant="secondary"
        icon="sell"
        :busy="sorting"
        :busy-label="$t('admin.catalog.genreSorting.sorting')"
        :disabled="!state.available || state.gamesToSort === 0"
        :aria-describedby="state.available ? undefined : 'admin-genre-sorting-off'"
        focusable-when-disabled
        @click="emit('sort')"
      >
        {{ $t("admin.catalog.genreSorting.sort") }}
      </UiButton>
    </div>

    <p
      v-if="!state.available"
      id="admin-genre-sorting-off"
      data-admin-genre-sorting-off
      class="px-4"
      :class="SUMMARY"
    >
      {{ $t("admin.catalog.genreSorting.off") }}
    </p>
    <p
      v-else-if="result"
      data-admin-genre-sorting-result
      role="status"
      class="flex items-center gap-2 px-4"
      :class="SUMMARY"
    >
      <UiIcon
        name="check"
        size="sm"
        class="flex-none"
      />
      {{ $t("admin.catalog.genreSorting.result", { ...result }, result.fitNoGenre) }}
    </p>
  </section>
</template>
