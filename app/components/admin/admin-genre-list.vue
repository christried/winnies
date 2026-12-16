<script setup lang="ts">
import type { Language } from "#shared/constants";
import type { Genre } from "#shared/utils/genres";

// A Game's Genres in the admin panel (spec #655, #711), on its page and in its row of the list of Games: a list of small
// sunken pills with each Genre's name in the page's language (the list's, ADR 0014), in the list's order, or the muted
// words for none (nothing without them: the Game's page says it in its own line). Built from the panel's tokens; the
// hand-off has no admin panel (`docs/design-deviations.md`).
defineProps<{
  /** The Game's Genres, in the list's order. */
  genres: readonly Genre[];
  /** What it says while there are none; nothing without it. */
  none?: string;
}>();

const { locale } = useI18n();
const language = computed(() => locale.value as Language);
</script>

<template>
  <ul
    v-if="genres.length > 0"
    data-admin-genres
    class="m-0 flex list-none flex-wrap gap-1.5 p-0"
  >
    <li
      v-for="genre in genres"
      :key="genre.key"
      :data-genre="genre.key"
      class="rounded-pill bg-surface-sunken px-2.5 py-1 text-xs leading-none [font-weight:var(--font-weight-heavy)] whitespace-nowrap text-text"
    >
      {{ genre.name[language] }}
    </li>
  </ul>
  <span
    v-else-if="none"
    data-admin-genres
    data-none
    class="text-text-muted"
  >
    {{ none }}
  </span>
</template>
