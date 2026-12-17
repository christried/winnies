<script lang="ts" setup>
import type { Language, Role } from "#shared/constants";
import type { AdminOwner } from "#shared/utils/admin-owner";
import type { AdminPageSize } from "#shared/utils/admin-pages";
import type { AdminPagesState } from "~/utils/admin-list-view";
import { isAdmin, mayChangeAccount } from "#shared/utils/admin";
import { MAX_ADMIN_SEARCH_LENGTH } from "#shared/utils/admin-pages";

// The admin panel's list of Owners (#586, spec #566 stories 44 to 48): every Owner with their name, email, join date,
// number of Winnies and whether they are an Admin. Name and email are read-only; the role is a switch and the delete a
// button, on every row but the acting Admin's own. A drawing only: the page fetches and writes. The same card and
// table as the list of Winnies (`admin-winnies.vue`); the hand-off has no admin panel (`docs/design-deviations.md`).
// Above the list the search of their Display names and emails (#833, spec #808 story 36), which the page asks the
// server for, so it covers every page. The Owner's name stands out in the Look's accent ink and display font (spec #808
// story 38, #834).
withDefaults(defineProps<{
  /** The Owners of the page, in the order to show. */
  owners: readonly AdminOwner[];
  /** The search as typed. */
  search?: string;
  /** Where the list's pages stand; none shows no page controls (#832). */
  paging?: AdminPagesState;
  /** The acting Admin, whose own row offers no role switch and no delete. */
  adminId: string;
  /** The Owners whose role is being written: their switch waits. */
  pending?: readonly string[];
}>(), {
  search: "",
});

const emit = defineEmits<{
  /** The search was typed in. */
  "update:search": [search: string];
  /** The switch asked for this role. The list changes only once the page has written it. */
  "role": [owner: AdminOwner, role: Role];
  /** The delete was pressed: the page asks first. */
  "delete": [owner: AdminOwner];
  /** Another page was asked for. */
  "update:page": [page: number];
  /** Another page size was chosen. */
  "update:size": [size: AdminPageSize];
}>();

const { locale } = useI18n();
const language = computed(() => locale.value as Language);

const HEAD = "px-4 py-3 text-left text-xs [font-weight:var(--font-weight-heavy)] text-text-muted hyphens-auto";
const CELL = "px-4 py-3.5 align-middle text-sm [font-weight:var(--font-weight-strong)] text-text";
</script>

<template>
  <section
    aria-labelledby="admin-owners-heading"
    class="flex flex-col gap-5 rounded-(--card-radius) bg-surface px-7 py-8 shadow-raised-lg max-sm:px-4"
  >
    <div class="flex flex-col gap-1.5 px-4">
      <h1
        id="admin-owners-heading"
        class="m-0 [font-family:var(--font-display)] text-[34px] leading-(--leading-label) [font-weight:var(--font-weight-display)] text-text"
      >
        {{ $t("admin.owners.heading") }}
      </h1>
      <p class="m-0 text-sm [font-weight:var(--font-weight-strong)] text-text-muted">
        {{ $t("admin.owners.summary") }}
      </p>
    </div>

    <div class="flex px-4">
      <UiTextInput
        :model-value="search"
        :label="$t('admin.owners.search')"
        :placeholder="$t('admin.owners.search')"
        hide-label
        type="search"
        :maxlength="MAX_ADMIN_SEARCH_LENGTH"
        class="min-w-[240px] flex-1"
        @update:model-value="emit('update:search', String($event ?? ''))"
      />
    </div>

    <p
      v-if="owners.length === 0"
      data-admin-empty
      class="m-0 rounded-[22px] bg-surface-sunken px-5 py-6 text-center text-sm [font-weight:var(--font-weight-strong)] text-text-muted"
    >
      {{ search.trim() === "" ? $t("admin.owners.empty") : $t("admin.owners.noMatch") }}
    </p>

    <!-- As in the list of Winnies: a scroll container the keys reach, for a table wider than the card below 1280px (#857). Positioned, so the
         head's hidden "Actions" scrolls with it rather than widen the page on a phone (#834). -->
    <div
      v-else
      data-admin-scroll
      role="group"
      tabindex="0"
      aria-labelledby="admin-owners-heading"
      class="relative overflow-auto rounded-[22px] focus-halo-outline"
    >
      <table class="w-full table-fixed border-collapse font-body max-xl:min-w-[820px]">
        <colgroup>
          <col class="w-[24%]">
          <col class="w-[28%]">
          <col class="w-[12%]">
          <col class="w-[10%]">
          <col class="w-[14%]">
          <col class="w-[12%]">
        </colgroup>
        <thead>
          <tr class="border-0 border-b-2 border-solid border-surface-sunken">
            <th scope="col" :class="HEAD">
              {{ $t("admin.owners.columns.name") }}
            </th>
            <th scope="col" :class="HEAD">
              {{ $t("admin.owners.columns.email") }}
            </th>
            <th scope="col" :class="HEAD">
              {{ $t("admin.owners.columns.joined") }}
            </th>
            <th
              scope="col"
              class="text-right"
              :class="[HEAD]"
            >
              {{ $t("admin.owners.columns.winnies") }}
            </th>
            <th scope="col" :class="HEAD">
              {{ $t("admin.owners.columns.admin") }}
            </th>
            <th scope="col" :class="HEAD">
              <span class="sr-only">{{ $t("admin.owners.columns.actions") }}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="owner in owners"
            :key="owner.id"
            data-admin-owner
            class="border-0 border-b-2 border-solid border-surface-sunken last:border-b-0"
          >
            <th
              scope="row"
              class="text-left [overflow-wrap:anywhere]"
              :class="[CELL]"
            >
              <span data-admin-owner-name :class="ADMIN_NAME">{{ owner.name }}</span> <span v-if="!mayChangeAccount(adminId, owner.id)" class="text-text-muted">({{ $t("admin.owners.you") }})</span>
            </th>
            <td class="[overflow-wrap:anywhere]" :class="[CELL]">
              {{ owner.email }}
            </td>
            <td class="whitespace-nowrap tabular-nums" :class="[CELL]">
              <time :datetime="adminDateIso(owner.createdAt)">{{ adminDateLabel(owner.createdAt, language) }}</time>
            </td>
            <td class="text-right tabular-nums" :class="[CELL]">
              {{ owner.winnieCount }}
            </td>
            <td :class="[CELL]">
              <UiSwitch
                :model-value="isAdmin(owner)"
                :label="$t('admin.owners.adminLabel', { name: owner.name })"
                :disabled="!mayChangeAccount(adminId, owner.id) || pending?.includes(owner.id)"
                @update:model-value="emit('role', owner, $event ? 'admin' : 'user')"
              />
            </td>
            <td class="text-right" :class="[CELL]">
              <UiIconButton
                icon="delete"
                size="sm"
                variant="ghost"
                :label="$t('admin.owners.delete', { name: owner.name })"
                :disabled="!mayChangeAccount(adminId, owner.id)"
                @click="emit('delete', owner)"
              />
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <AdminPages
      v-if="paging"
      :paging="paging"
      :label="$t('admin.owners.pages')"
      @update:page="emit('update:page', $event)"
      @update:size="emit('update:size', $event)"
    />
  </section>
</template>
