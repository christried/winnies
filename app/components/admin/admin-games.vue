<script lang="ts" setup>
import type { Review } from "#shared/constants";
import type { AdminGame, GameFilter } from "#shared/utils/admin-catalog";
import type { AdminPageSize } from "#shared/utils/admin-pages";
import type { AdminPagesState } from "~/utils/admin-list-view";
import type { Genre } from "#shared/utils/genres";
import { MAX_CHALLENGE_TEXT_LENGTH } from "#shared/constants";
import { GAME_FILTERS } from "#shared/utils/admin-catalog";

// The Catalog's list of Games (spec #654 stories 7 to 13, #702): a Review filter, or the Games that fit no Genre (#712),
// a search, and each Game with its name, which opens its page (#703), Review, Owners, Challenges, Unreviewed Variants
// and Genres (spec #655, #711) or that it fits none, the most played first, with Approve and Reject, one click
// each. A drawing only: the page fetches, searches, writes and holds the page; the page controls are under the list
// (#832), and the filter and the search cover every page. The same card and table as the list of Owners
// (`admin-owners.vue`); the hand-off has no admin panel (`docs/design-deviations.md`).
defineProps<{
  /** The Games of the page, in the order to show. */
  games: readonly AdminGame[];
  /** The list of Genres (ADR 0014), which names each Game's. */
  genreList: readonly Genre[];
  /** The Review the list is filtered by, or all, or the Games that fit no Genre. */
  filter: GameFilter;
  /** The search as typed. */
  search: string;
  /** Where the list's pages stand; none shows no page controls. */
  paging?: AdminPagesState;
  /** The Games whose Review is being written: their buttons wait. */
  pending?: readonly string[];
}>();

const emit = defineEmits<{
  /** Another filter was chosen. */
  "update:filter": [filter: GameFilter];
  /** The search was typed in. */
  "update:search": [search: string];
  /** Approve or Reject was pressed. The row changes only once the page has written it. */
  "review": [game: AdminGame, review: Review];
  /** Another page was asked for. */
  "update:page": [page: number];
  /** Another page size was chosen. */
  "update:size": [size: AdminPageSize];
}>();

const { t } = useI18n();
const filters = computed(() => GAME_FILTERS.map(value => ({
  value,
  label: t(GAME_FILTER_WORDS[value]),
})));

const HEAD = "px-4 py-3 text-left text-xs [font-weight:var(--font-weight-heavy)] whitespace-nowrap text-text-muted";
const CELL = "px-4 py-3.5 align-middle text-sm [font-weight:var(--font-weight-strong)] text-text";
</script>

<template>
  <section
    aria-labelledby="admin-games-heading"
    class="flex flex-col gap-5 rounded-(--card-radius) bg-surface px-7 py-8 shadow-raised-lg max-sm:px-4"
  >
    <div class="flex flex-col gap-1.5 px-4">
      <h1
        id="admin-games-heading"
        class="m-0 [font-family:var(--font-display)] text-[34px] leading-(--leading-label) [font-weight:var(--font-weight-display)] text-text"
      >
        {{ $t("admin.catalog.gameList.heading") }}
      </h1>
      <p class="m-0 text-sm [font-weight:var(--font-weight-strong)] text-text-muted">
        {{ $t("admin.catalog.gameList.summary") }}
      </p>
    </div>

    <div class="flex flex-wrap items-center gap-4 px-4">
      <UiSegmented
        :model-value="filter"
        :options="filters"
        :label="$t('admin.catalog.gameList.filter')"
        @update:model-value="emit('update:filter', $event)"
      />
      <UiTextInput
        :model-value="search"
        :label="$t('admin.catalog.gameList.search')"
        :placeholder="$t('admin.catalog.gameList.search')"
        hide-label
        type="search"
        :maxlength="MAX_CHALLENGE_TEXT_LENGTH"
        class="min-w-[240px] flex-1"
        @update:model-value="emit('update:search', String($event ?? ''))"
      />
    </div>

    <p
      v-if="games.length === 0"
      data-admin-empty
      class="m-0 rounded-[22px] bg-surface-sunken px-5 py-6 text-center text-sm [font-weight:var(--font-weight-strong)] text-text-muted"
    >
      {{ $t("admin.catalog.gameList.empty") }}
    </p>

    <!-- As in the list of Winnies: a scroll container the keys reach, for a table wider than the card. -->
    <div
      v-else
      data-admin-scroll
      role="group"
      tabindex="0"
      aria-labelledby="admin-games-heading"
      class="overflow-auto rounded-[22px] focus-halo-outline"
    >
      <table class="w-full min-w-[1140px] border-collapse font-body">
        <thead>
          <tr class="border-0 border-b-2 border-solid border-surface-sunken">
            <th scope="col" :class="HEAD">
              {{ $t("admin.catalog.gameList.columns.name") }}
            </th>
            <th scope="col" :class="HEAD">
              {{ $t("admin.catalog.gameList.columns.review") }}
            </th>
            <th
              scope="col"
              class="text-right"
              :class="[HEAD]"
            >
              {{ $t("admin.catalog.gameList.columns.owners") }}
            </th>
            <th
              scope="col"
              class="text-right"
              :class="[HEAD]"
            >
              {{ $t("admin.catalog.gameList.columns.challenges") }}
            </th>
            <th
              scope="col"
              class="text-right"
              :class="[HEAD]"
            >
              {{ $t("admin.catalog.gameList.columns.unreviewedWinConditions") }}
            </th>
            <th scope="col" :class="HEAD">
              {{ $t("admin.catalog.gameList.columns.genres") }}
            </th>
            <th scope="col" :class="HEAD">
              <span class="sr-only">{{ $t("admin.catalog.gameList.columns.actions") }}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="game in games"
            :key="game.id"
            data-admin-game
            class="border-0 border-b-2 border-solid border-surface-sunken last:border-b-0"
          >
            <!-- A Game's name is what Owners typed: never translated -->
            <th
              scope="row"
              class="max-w-[360px] text-left [overflow-wrap:anywhere]"
              :class="[CELL]"
            >
              <NuxtLink
                :to="`/admin/catalog/games/${game.id}`"
                class="rounded-sm text-text underline decoration-2 underline-offset-4 focus-halo-outline"
              >
                {{ game.name }}
              </NuxtLink>
            </th>
            <td
              class="whitespace-nowrap"
              :class="[CELL]"
              :data-review="game.review"
            >
              {{ $t(REVIEW_WORDS[game.review]) }}
            </td>
            <td class="text-right tabular-nums" :class="[CELL]">
              {{ game.ownerCount }}
            </td>
            <td class="text-right tabular-nums" :class="[CELL]">
              {{ game.challengeCount }}
            </td>
            <td class="text-right tabular-nums" :class="[CELL]">
              {{ game.unreviewedWinConditionCount }}
            </td>
            <td
              class="min-w-[180px]"
              :class="[CELL]"
            >
              <AdminGenreList :genres="namedGenres(genreList, game.genres)" :none="$t(game.fitsNoGenre ? 'admin.catalog.gameList.fitsNoGenre' : 'admin.catalog.gameList.noGenres')" />
            </td>
            <td :class="[CELL]">
              <div class="flex justify-end gap-2">
                <UiButton
                  size="sm"
                  variant="secondary"
                  icon="check"
                  :aria-label="$t('admin.catalog.gameList.approveLabel', { name: game.name })"
                  :disabled="game.review === 'approved' || pending?.includes(game.id)"
                  @click="emit('review', game, 'approved')"
                >
                  {{ $t("admin.catalog.gameList.approve") }}
                </UiButton>
                <UiButton
                  size="sm"
                  variant="ghost"
                  icon="close"
                  :aria-label="$t('admin.catalog.gameList.rejectLabel', { name: game.name })"
                  :disabled="game.review === 'rejected' || pending?.includes(game.id)"
                  @click="emit('review', game, 'rejected')"
                >
                  {{ $t("admin.catalog.gameList.reject") }}
                </UiButton>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <AdminPages
      v-if="paging"
      :paging="paging"
      :label="$t('admin.catalog.gameList.pages')"
      @update:page="emit('update:page', $event)"
      @update:size="emit('update:size', $event)"
    />
  </section>
</template>
