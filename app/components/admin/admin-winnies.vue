<script lang="ts" setup>
import type { GameMode, Language } from "#shared/constants";
import type { AdminPageSize } from "#shared/utils/admin-pages";
import type { AdminWinnie } from "#shared/utils/admin-winnie";
import type { ProfileSort } from "#shared/utils/winnie-sorts";
import type { WinnieState } from "#shared/utils/winnie-state";
import type { AdminPagesState } from "~/utils/admin-list-view";
import { MAX_ADMIN_SEARCH_LENGTH } from "#shared/utils/admin-pages";
import { toggleProfileState } from "~/utils/profile-view";
import { winnieStateChips } from "~/utils/winnie-state-chips";

// The admin panel's list of Winnies (#584, spec #566 story 34): every Winnie of every Owner with its Owner, name,
// created date, number of Challenges, Game Mode with a Gauntlet's Run (spec #698) and Winnie state; its name leads to its page (#585). A drawing only: the page fetches. A plain table on a raised
// card, in the Workspace's look; the hand-off has no admin panel (`docs/design-deviations.md`). A long name wraps
// inside its cell, and below 1280px a table wider than the card scrolls inside it, with the app's scrollbar. The page controls are
// under the list (#832). Above it (#833, spec #808 stories 30 to 32) the search of the Winnies' and the Owners' names
// and the Profile's sort button, under them the Game Mode and the Profile's state chips; the page asks the server, so
// they cover every page. The Game Mode is a chip from the Game Mode tokens, the Winnie state the app's state pill, and the
// Winnie's and the Owner's names stand out in the Look's accent ink and display font (spec #808 stories 33 to 35, #834).
const props = withDefaults(defineProps<{
  /** The Winnies of the page, in the order to show. */
  winnies: readonly AdminWinnie[];
  /** The search as typed. */
  search?: string;
  /** The Winnie states whose chips are on; none is All. */
  states?: readonly WinnieState[];
  /** The Game Mode listed, or both. */
  mode?: GameMode | "all";
  /** The sort in force. */
  sort?: ProfileSort;
  /** Where the list's pages stand; none shows no page controls. */
  paging?: AdminPagesState;
}>(), {
  search: "",
  states: () => [],
  mode: "all",
  sort: "created-newest",
});

const emit = defineEmits<{
  /** The search was typed in. */
  "update:search": [search: string];
  /** A state's chip, or All, was pressed: the states on after it. */
  "update:states": [states: WinnieState[]];
  /** Another Game Mode, or both, was chosen. */
  "update:mode": [mode: GameMode | "all"];
  /** A sort was chosen. */
  "update:sort": [sort: ProfileSort];
  /** Another page was asked for. */
  "update:page": [page: number];
  /** Another page size was chosen. */
  "update:size": [size: AdminPageSize];
}>();

const { locale, t } = useI18n();
const language = computed(() => locale.value as Language);

const chips = computed(() => winnieStateChips(t));
const modes = computed(() => (["all", "standard", "gauntlet"] as const).map(value => ({
  value,
  label: t(`admin.winnies.modeFilter.${value}`),
})));
// Whether a search or a filter narrows the list, so an empty one says nothing matches rather than none exist
const narrowed = computed(() => props.search.trim() !== "" || props.states.length > 0 || props.mode !== "all");

const HEAD = "px-4 py-3 text-left text-xs [font-weight:var(--font-weight-heavy)] text-text-muted hyphens-auto";
const CELL = "px-4 py-3.5 align-top text-sm [font-weight:var(--font-weight-strong)] text-text";
</script>

<template>
  <section
    aria-labelledby="admin-winnies-heading"
    class="flex flex-col gap-5 rounded-(--card-radius) bg-surface px-7 py-8 shadow-raised-lg max-sm:px-4"
  >
    <div class="flex flex-col gap-1.5 px-4">
      <h1
        id="admin-winnies-heading"
        class="m-0 [font-family:var(--font-display)] text-[34px] leading-(--leading-label) [font-weight:var(--font-weight-display)] text-text"
      >
        {{ $t("admin.winnies.heading") }}
      </h1>
      <p class="m-0 text-sm [font-weight:var(--font-weight-strong)] text-text-muted">
        {{ $t("admin.winnies.summary") }}
      </p>
    </div>

    <div class="flex flex-col gap-3 px-4">
      <div class="flex flex-wrap items-center gap-3">
        <UiTextInput
          :model-value="search"
          :label="$t('admin.winnies.search')"
          :placeholder="$t('admin.winnies.search')"
          hide-label
          type="search"
          :maxlength="MAX_ADMIN_SEARCH_LENGTH"
          class="min-w-[240px] flex-1"
          @update:model-value="emit('update:search', String($event ?? ''))"
        />
        <ProfileSort
          class="max-sm:basis-full"
          :model-value="sort"
          @update:model-value="emit('update:sort', $event)"
        />
      </div>
      <div class="flex flex-wrap items-center gap-3">
        <UiSegmented
          :model-value="mode"
          :options="modes"
          :label="$t('admin.winnies.modeFilter.label')"
          fit
          @update:model-value="emit('update:mode', $event)"
        />
        <UiFilterChips
          :model-value="states"
          :options="chips"
          :label="$t('profile.winnies.filter.label')"
          :all-label="$t('profile.winnies.filter.all')"
          @toggle="emit('update:states', toggleProfileState(states, $event))"
          @clear="emit('update:states', [])"
        />
      </div>
    </div>

    <p
      v-if="winnies.length === 0"
      data-admin-empty
      class="m-0 rounded-[22px] bg-surface-sunken px-5 py-6 text-center text-sm [font-weight:var(--font-weight-strong)] text-text-muted"
    >
      {{ narrowed ? $t("admin.winnies.noMatch") : $t("admin.winnies.empty") }}
    </p>

    <!-- A scroll container that can be reached with the keys, so a keyboard user scrolls a table wider than the card.
         From 1280px none is (#857): the columns share the width by the shares below, and the table's own layout keeps each
         at least as wide as what its cells cannot break (a date, the Game Mode's chip, the state pill), so nothing runs into
         the next column or past the card; at 1280px each share holds that much in every language. The other tables of the
         panel are laid out the same way. A group, not a region: the section around it is the landmark of that name. -->
    <div
      v-else
      data-admin-scroll
      role="group"
      tabindex="0"
      aria-labelledby="admin-winnies-heading"
      class="relative overflow-auto rounded-[22px] focus-halo-outline"
    >
      <table class="w-full border-collapse font-body max-xl:min-w-[720px]">
        <colgroup>
          <col class="w-[28%]">
          <col class="w-[18%]">
          <col class="w-[10%]">
          <col class="w-[9%]">
          <col class="w-[18%]">
          <col class="w-[17%]">
        </colgroup>
        <thead>
          <tr class="border-0 border-b-2 border-solid border-surface-sunken">
            <th scope="col" :class="HEAD">
              {{ $t("admin.winnies.columns.name") }}
            </th>
            <th scope="col" :class="HEAD">
              {{ $t("admin.winnies.columns.owner") }}
            </th>
            <th scope="col" :class="HEAD">
              {{ $t("admin.winnies.columns.created") }}
            </th>
            <th
              scope="col"
              class="text-right"
              :class="[HEAD]"
            >
              {{ $t("admin.winnies.columns.challenges") }}
            </th>
            <th scope="col" :class="HEAD">
              {{ $t("admin.winnies.columns.gameMode") }}
            </th>
            <th scope="col" :class="HEAD">
              {{ $t("admin.winnies.columns.state") }}
            </th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="winnie in winnies"
            :key="winnie.id"
            data-admin-winnie
            class="border-0 border-b-2 border-solid border-surface-sunken last:border-b-0"
          >
            <th
              scope="row"
              class="text-left [overflow-wrap:anywhere]"
              :class="[CELL]"
            >
              <!-- The way to the Winnie's page, where the Admin repairs it (#585). -->
              <NuxtLink
                :to="`/admin/winnies/${winnie.id}`"
                :class="ADMIN_NAME"
                class="rounded-sm underline decoration-2 underline-offset-4 focus-halo-outline"
              >
                {{ winnie.name }}
              </NuxtLink>
            </th>
            <td class="[overflow-wrap:anywhere]" :class="[CELL]">
              <span data-admin-owner-name :class="ADMIN_NAME">{{ winnie.owner.name }}</span>
            </td>
            <td class="whitespace-nowrap tabular-nums" :class="[CELL]">
              <time :datetime="adminDateIso(winnie.createdAt)">{{ adminDateLabel(winnie.createdAt, language) }}</time>
            </td>
            <td class="text-right tabular-nums" :class="[CELL]">
              {{ winnie.challengeCount }}
            </td>
            <td
              class="whitespace-nowrap"
              :class="[CELL]"
              :data-game-mode="winnie.gameMode"
            >
              <span
                class="inline-flex h-[30px] items-center gap-1.5 rounded-pill px-3 text-[13px] leading-none [font-weight:var(--font-weight-heavy)] whitespace-nowrap"
                :class="[ADMIN_MODE_CHIPS[winnie.gameMode].tone, ADMIN_MODE_CHIPS[winnie.gameMode].icon && 'pl-2']"
              >
                <UiIcon
                  v-if="ADMIN_MODE_CHIPS[winnie.gameMode].icon"
                  :name="ADMIN_MODE_CHIPS[winnie.gameMode].icon!"
                  size="sm"
                  fill
                  :weight="600"
                />
                {{ adminGameModeLabel(winnie, t) }}
              </span>
            </td>
            <td
              class="whitespace-nowrap"
              :class="[CELL]"
              :data-state="winnie.state"
            >
              <UiStatePill :variant="winnie.state" size="sm" />
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <AdminPages
      v-if="paging"
      :paging="paging"
      :label="$t('admin.winnies.pages')"
      @update:page="emit('update:page', $event)"
      @update:size="emit('update:size', $event)"
    />
  </section>
</template>
