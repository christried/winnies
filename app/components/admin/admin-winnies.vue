<script lang="ts" setup>
import type { Language } from "#shared/constants";
import type { AdminPageSize } from "#shared/utils/admin-pages";
import type { AdminWinnie } from "#shared/utils/admin-winnie";
import type { AdminPagesState } from "~/utils/admin-list-view";

// The admin panel's list of Winnies (#584, spec #566 story 34): every Winnie of every Owner with its Owner, name,
// created date, number of Challenges, Game Mode with a Gauntlet's Run (spec #698) and Winnie state; its name leads to its page (#585). A drawing only: the page fetches. A plain table on a raised
// card, in the Workspace's look; the hand-off has no admin panel (`docs/design-deviations.md`). A long name wraps
// inside its cell, and a table wider than the card scrolls inside it, with the app's scrollbar. The page controls are
// under the list (#832).
defineProps<{
  /** The Winnies of the page, in the order to show. */
  winnies: readonly AdminWinnie[];
  /** Where the list's pages stand; none shows no page controls. */
  paging?: AdminPagesState;
}>();

const emit = defineEmits<{
  /** Another page was asked for. */
  "update:page": [page: number];
  /** Another page size was chosen. */
  "update:size": [size: AdminPageSize];
}>();

const { locale, t } = useI18n();
const language = computed(() => locale.value as Language);

const HEAD = "px-4 py-3 text-left text-xs [font-weight:var(--font-weight-heavy)] whitespace-nowrap text-text-muted";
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

    <p
      v-if="winnies.length === 0"
      data-admin-empty
      class="m-0 rounded-[22px] bg-surface-sunken px-5 py-6 text-center text-sm [font-weight:var(--font-weight-strong)] text-text-muted"
    >
      {{ $t("admin.winnies.empty") }}
    </p>

    <!-- A scroll container that can be reached with the keys, so a keyboard user scrolls a table wider than the card.
         A group, not a region: the section around it is the landmark of that name. -->
    <div
      v-else
      data-admin-scroll
      role="group"
      tabindex="0"
      aria-labelledby="admin-winnies-heading"
      class="overflow-auto rounded-[22px] focus-halo-outline"
    >
      <table class="w-full min-w-[720px] border-collapse font-body">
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
              class="max-w-[380px] text-left [overflow-wrap:anywhere]"
              :class="[CELL]"
            >
              <!-- The way to the Winnie's page, where the Admin repairs it (#585). -->
              <NuxtLink
                :to="`/admin/winnies/${winnie.id}`"
                class="rounded-sm text-text underline decoration-2 underline-offset-4 focus-halo-outline"
              >
                {{ winnie.name }}
              </NuxtLink>
            </th>
            <td class="max-w-[260px] [overflow-wrap:anywhere]" :class="[CELL]">
              {{ winnie.owner.name }}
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
              {{ adminGameModeLabel(winnie, t) }}
            </td>
            <td
              class="whitespace-nowrap"
              :class="[CELL]"
              :data-state="winnie.state"
            >
              {{ $t(ADMIN_STATE_WORDS[winnie.state]) }}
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
