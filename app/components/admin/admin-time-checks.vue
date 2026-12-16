<script lang="ts" setup>
import type { TimeCheckResult } from "#shared/constants";
import type { AdminTimeCheck } from "#shared/utils/admin-catalog";
import type { AdminPageSize } from "#shared/utils/admin-pages";
import type { AdminPagesState } from "~/utils/admin-list-view";
import type { MessageKey } from "~/utils/translate";
import { formatChallengeDuration } from "#shared/utils/timer";
import { expectedTimeWords } from "~/utils/admin-expected-time";

// The Catalog's list of Time checks (spec #654 stories 44 to 51, #705): each Won Challenge that waits, the most played
// Games first, with what its Owner typed, the Catalog's names, its time and Counter, its Variant's Expected time
// and counted times, a link to its Winnie in the panel, and Counts and Doesn't count, one click each. A check given stays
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
  /** Counts or Doesn't count was pressed. The row changes only once the page has given it. */
  "check": [timeCheck: AdminTimeCheck, result: TimeCheckResult];
  /** Another page was asked for. */
  "update:page": [page: number];
  /** Another page size was chosen. */
  "update:size": [size: AdminPageSize];
}>();

const { t } = useI18n();

/**
 * A Variant's text or name as the list shows it and names its buttons with: none has the words for it.
 * @param text what the Owner typed, or the Catalog's name
 * @returns the text, or the words for none
 */
function winConditionText(text: string): string {
  return text.trim() || t("admin.catalog.timeCheckList.noWinCondition");
}

/**
 * The names of a row's buttons: the game and the Variant as the Owner typed them.
 * @param timeCheck the row's Time check
 * @returns the values of the buttons' names
 */
function named(timeCheck: AdminTimeCheck) {
  return {
    game: timeCheck.game.trim(),
    winCondition: winConditionText(timeCheck.spec),
  };
}

/**
 * Whether a row's buttons wait: its check is being given.
 * @param timeCheck the row's Time check
 * @returns true while they do
 */
function waiting(timeCheck: AdminTimeCheck): boolean {
  return Boolean(props.pending?.includes(timeCheck.id));
}

const RESULT_WORDS: Record<TimeCheckResult, MessageKey> = {
  "counts": "admin.catalog.timeCheckList.counts",
  "doesnt-count": "admin.catalog.timeCheckList.doesntCount",
};

const HEAD = "px-4 py-3 text-left text-xs [font-weight:var(--font-weight-heavy)] whitespace-nowrap text-text-muted";
const CELL = "px-4 py-3.5 align-middle text-sm [font-weight:var(--font-weight-strong)] text-text";
const SECOND_LINE = "text-xs text-text-muted";
const NONE = "italic";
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

    <!-- As in the list of Games: a scroll container the keys reach, for a table wider than the card. -->
    <div
      v-else
      data-admin-scroll
      role="group"
      tabindex="0"
      aria-labelledby="admin-time-checks-heading"
      class="overflow-auto rounded-[22px] focus-halo-outline"
    >
      <table class="w-full min-w-[1080px] border-collapse font-body">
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
          <tr
            v-for="timeCheck in timeChecks"
            :key="timeCheck.id"
            data-admin-time-check
            :data-result="given?.[timeCheck.id]"
            class="border-0 border-b-2 border-solid border-surface-sunken last:border-b-0"
          >
            <!-- What the Owner typed and the Catalog's names: never translated; none has the words for it -->
            <th
              scope="row"
              class="max-w-[280px] text-left [overflow-wrap:anywhere]"
              :class="[CELL]"
            >
              <span class="block">{{ timeCheck.game }}</span>
              <span
                class="block"
                :class="[SECOND_LINE, timeCheck.spec.trim() ? '' : NONE]"
              >{{ winConditionText(timeCheck.spec) }}</span>
            </th>
            <td class="max-w-[280px] [overflow-wrap:anywhere]" :class="[CELL]">
              <span class="block">{{ timeCheck.gameName }}</span>
              <span
                class="block"
                :class="[SECOND_LINE, timeCheck.winConditionName ? '' : NONE]"
              >{{ winConditionText(timeCheck.winConditionName) }}</span>
            </td>
            <td class="text-right whitespace-nowrap tabular-nums" :class="[CELL]">
              {{ formatChallengeDuration(timeCheck.seconds, true) }}
            </td>
            <td
              class="text-right whitespace-nowrap tabular-nums"
              :class="[CELL, timeCheck.target > 0 ? '' : 'text-text-muted']"
            >
              {{ timeCheck.target > 0
                ? $t("admin.catalog.timeCheckList.counter", { count: timeCheck.count, target: timeCheck.target })
                : $t("admin.catalog.timeCheckList.noCounter") }}
            </td>
            <td
              class="text-right whitespace-nowrap tabular-nums"
              :class="[CELL, timeCheck.expectedSeconds === null ? 'text-text-muted' : '']"
            >
              {{ timeCheck.expectedSeconds === null
                ? $t("admin.catalog.timeCheckList.noExpectedTime")
                : expectedTimeWords(timeCheck.expectedSeconds, timeCheck.countable, t) }}
            </td>
            <td class="text-right tabular-nums" :class="[CELL]">
              {{ timeCheck.countedTimeCount }}
            </td>
            <td :class="[CELL]">
              <div class="flex items-center justify-end gap-2">
                <UiButton
                  size="sm"
                  variant="ghost"
                  icon="arrow_forward"
                  :href="`/admin/winnies/${timeCheck.winnieId}`"
                  :aria-label="$t('admin.catalog.timeCheckList.openWinnieLabel', named(timeCheck))"
                >
                  {{ $t("admin.catalog.timeCheckList.openWinnie") }}
                </UiButton>
                <!-- The check given, said once it is: the buttons it was given with are gone -->
                <span
                  v-if="given?.[timeCheck.id]"
                  role="status"
                  data-admin-given
                  class="inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <UiIcon
                    :name="given[timeCheck.id] === 'counts' ? 'check' : 'close'"
                    size="sm"
                  />
                  {{ $t(RESULT_WORDS[given[timeCheck.id]!]) }}
                </span>
                <template v-else>
                  <UiButton
                    size="sm"
                    variant="secondary"
                    icon="check"
                    :aria-label="$t('admin.catalog.timeCheckList.countsLabel', named(timeCheck))"
                    :disabled="waiting(timeCheck)"
                    @click="emit('check', timeCheck, 'counts')"
                  >
                    {{ $t("admin.catalog.timeCheckList.counts") }}
                  </UiButton>
                  <UiButton
                    size="sm"
                    variant="ghost"
                    icon="close"
                    :aria-label="$t('admin.catalog.timeCheckList.doesntCountLabel', named(timeCheck))"
                    :disabled="waiting(timeCheck)"
                    @click="emit('check', timeCheck, 'doesnt-count')"
                  >
                    {{ $t("admin.catalog.timeCheckList.doesntCount") }}
                  </UiButton>
                </template>
              </div>
            </td>
          </tr>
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
