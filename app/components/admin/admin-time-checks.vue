<script lang="ts" setup>
import type { TimeCheckResult } from "#shared/constants";
import type { AdminTimeCheck } from "#shared/utils/admin-catalog";
import type { AdminPageSize } from "#shared/utils/admin-pages";
import type { AdminPagesState } from "~/utils/admin-list-view";
import type { TimeCheckCorrection } from "~/utils/admin-time-check";

// The Catalog's list of Time checks (spec #654 stories 44 to 51, #705): each Won Challenge that waits, the most played
// Games first, with what its Owner typed, the Catalog's names, its time and Counter, its Variant's Expected time
// and counted times, a link to its Winnie in the panel, and Counts and Doesn't count, one click each; each row corrects
// its time and Units and sets the Expected time before Counts (#839, `admin-time-check-row.vue`). A check given stays
// in its row, the buttons gone, until the list is read again. A drawing only: the page fetches, gives the checks and
// holds the page; the page controls are under the list (#832). The same card and table as the list of Games
// (`admin-games.vue`); the hand-off has no admin panel (`docs/design-deviations.md`).
const props = defineProps<{
  /** The Time checks of the page, in the order to show. */
  timeChecks: readonly AdminTimeCheck[];
  /** The checks given since the list was read, by Challenge: their rows show the result. */
  given?: Readonly<Record<string, TimeCheckResult>>;
  /** Where the list's pages stand; none shows no page controls. */
  paging?: AdminPagesState;
  /** The Challenges whose check is being given: their buttons wait. */
  pending?: readonly string[];
}>();

const emit = defineEmits<{
  /**
   * Counts, with the row's corrections (#839), or Doesn't count was pressed. The row changes only once the page has
   * given it.
   */
  "check": [timeCheck: AdminTimeCheck, result: TimeCheckResult, correction?: TimeCheckCorrection];
  /** Another page was asked for. */
  "update:page": [page: number];
  /** Another page size was chosen. */
  "update:size": [size: AdminPageSize];
}>();

/**
 * Whether a row's buttons wait: its check is being given.
 * @param timeCheck the row's Time check
 * @returns true while they do
 */
function waiting(timeCheck: AdminTimeCheck): boolean {
  return Boolean(props.pending?.includes(timeCheck.id));
}

const HEAD = "px-4 py-3 text-left text-xs [font-weight:var(--font-weight-heavy)] text-text-muted hyphens-auto";
</script>

<template>
  <section
    aria-labelledby="admin-time-checks-heading"
    class="flex flex-col gap-5 rounded-(--card-radius) bg-surface px-7 py-8 shadow-raised-lg max-sm:px-4"
  >
    <div class="flex flex-col gap-1.5 px-4">
      <h1
        id="admin-time-checks-heading"
        class="m-0 [font-family:var(--font-display)] text-[34px] leading-(--leading-label) [font-weight:var(--font-weight-display)] text-text"
      >
        {{ $t("admin.catalog.timeCheckList.heading") }}
      </h1>
      <p class="m-0 text-sm [font-weight:var(--font-weight-strong)] text-text-muted">
        {{ $t("admin.catalog.timeCheckList.summary") }}
      </p>
    </div>

    <p
      v-if="timeChecks.length === 0"
      data-admin-empty
      class="m-0 rounded-[22px] bg-surface-sunken px-5 py-6 text-center text-sm [font-weight:var(--font-weight-strong)] text-text-muted"
    >
      {{ $t("admin.catalog.timeCheckList.empty") }}
    </p>

    <!-- As in the list of Games: a scroll container the keys reach, for a table wider than the card below 1280px (#857). Positioned, so the
      head's hidden words stay inside it and a phone's page never scrolls sideways (#839). -->
    <div
      v-else
      data-admin-scroll
      role="group"
      tabindex="0"
      aria-labelledby="admin-time-checks-heading"
      class="relative overflow-auto rounded-[22px] focus-halo-outline"
    >
      <table class="w-full table-fixed border-collapse font-body max-xl:min-w-[1320px]">
        <colgroup>
          <col class="w-[14%]">
          <col class="w-[14%]">
          <col class="w-[12%]">
          <col class="w-[7%]">
          <col class="w-[7%]">
          <col class="w-[8%]">
          <col class="w-[12%]">
          <col class="w-[6%]">
          <col class="w-[20%]">
        </colgroup>
        <thead>
          <tr class="border-0 border-b-2 border-solid border-surface-sunken">
            <th scope="col" :class="HEAD">
              {{ $t("admin.catalog.timeCheckList.columns.challenge") }}
            </th>
            <th scope="col" :class="HEAD">
              {{ $t("admin.catalog.timeCheckList.columns.catalog") }}
            </th>
            <th
              scope="col"
              class="text-right"
              :class="[HEAD]"
            >
              {{ $t("admin.catalog.timeCheckList.columns.time") }}
            </th>
            <th
              scope="col"
              class="text-right"
              :class="[HEAD]"
            >
              {{ $t("admin.catalog.timeCheckList.columns.counter") }}
            </th>
            <th
              scope="col"
              class="text-right"
              :class="[HEAD]"
            >
              {{ $t("admin.catalog.timeCheckList.columns.units") }}
            </th>
            <th
              scope="col"
              class="text-right"
              :class="[HEAD]"
            >
              {{ $t("admin.catalog.timeCheckList.columns.perUnit") }}
            </th>
            <th
              scope="col"
              class="text-right"
              :class="[HEAD]"
            >
              {{ $t("admin.catalog.timeCheckList.columns.expectedTime") }}
            </th>
            <th
              scope="col"
              class="text-right"
              :class="[HEAD]"
            >
              {{ $t("admin.catalog.timeCheckList.columns.countedTimes") }}
            </th>
            <th scope="col" :class="HEAD">
              <span class="sr-only">{{ $t("admin.catalog.timeCheckList.columns.actions") }}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          <!-- Keyed by the time and Variant loaded: a row read again with others opens its fields afresh -->
          <AdminTimeCheckRow
            v-for="timeCheck in timeChecks"
            :key="`${timeCheck.id}:${timeCheck.seconds}:${timeCheck.winConditionId}`"
            :time-check="timeCheck"
            :given="given?.[timeCheck.id]"
            :pending="waiting(timeCheck)"
            @check="(checked, result, correction) => emit('check', checked, result, correction)"
          />
        </tbody>
      </table>
    </div>

    <AdminPages
      v-if="paging"
      :paging="paging"
      :label="$t('admin.catalog.timeCheckList.pages')"
      @update:page="emit('update:page', $event)"
      @update:size="emit('update:size', $event)"
    />
  </section>
</template>
