<script lang="ts" setup>
import type { Review } from "#shared/constants";
import type { AdminGameDetail, AdminWinCondition } from "#shared/utils/admin-catalog";
import type { Genre } from "#shared/utils/genres";
import type { CatalogTarget } from "~/utils/admin-catalog-target";
import type { ExpectedTimeTarget } from "~/utils/admin-expected-time";
import { REVIEWS } from "#shared/constants";
import { mergeableWinCondition } from "~/utils/admin-catalog-merge";
import { expectedTimeWords } from "~/utils/admin-expected-time";

// A Game's page in the admin panel (spec #654 stories 15 to 17 and 28 to 33, #703): its name, its Review, which the
// Admin changes, back to Unreviewed too, the spellings its Challenges use with how often, and its Variants, "no
// Variant" among them, each with its name, Review, Owners, Challenges, counted times and Expected time (#705), with
// Approve and Reject, one click each.
// A drawing only: the page fetches and writes. The same card and tables as the list of Games (`admin-games.vue`); the
// hand-off has no admin panel (`docs/design-deviations.md`).
//
// Fixing and clearing the Game's name sit under the heading, a Variant's in its row's actions, "no Variant"
// having none (#704). A Variant's Expected time is the Admin's own when they set it (#706), with the median of its
// counted times beside it, set and removed by the buttons in its row's actions. "Merge into…" (#707) sits beside Fix name
// for the Game, and in a Variant's row actions where the Game has another with a name: "no Variant" neither
// merges nor takes another. Under the Review, the Game's Genres (spec #655, #711) and who set them, or that it fits no
// Genre (#712), with "Set Genres" and, once an Admin set them, "Hand back to Winnies".
// A Variant's Countable (ADR 0016, #838) is a switch in its row, with the line that says whether an Admin chose it or
// why Winnies' rule did, and once an Admin chose, the button that hands it back to the rule. A Countable Variant's
// Expected time, and the median beside an Admin's, read "per Unit".
const props = defineProps<{
  /** The Game as the admin API answered it. */
  game: AdminGameDetail;
  /** The list of Genres (ADR 0014), which names the Game's. */
  genreList: readonly Genre[];
  /** The Game's id or Variants' ids whose Review or name is being written: their controls wait. */
  pending?: readonly string[];
}>();

const emit = defineEmits<{
  /** Another Review was chosen for the Game. It shows once the page has written it. */
  reviewGame: [review: Review];
  /** Approve or Reject was pressed on a Variant. The row changes only once the page has written it. */
  reviewWinCondition: [winCondition: AdminWinCondition, review: Review];
  /** Fix name was pressed, on the Game or a Variant (#704): the page asks for the name. */
  fixName: [target: CatalogTarget];
  /** Clear fixed name was pressed (#704). It shows once the page has written it. */
  clearName: [target: CatalogTarget];
  /** Set Expected time was pressed on a Variant (#706): the page asks for the time. */
  setExpectedTime: [target: ExpectedTimeTarget];
  /** Remove Expected time was pressed (#706), which brings the median back. It shows once the page has written it. */
  removeExpectedTime: [target: ExpectedTimeTarget];
  /**
   * A Variant's Countable switch was flipped, or its hand-back pressed with null (#838). It shows once the page has
   * written it.
   */
  setCountable: [winCondition: AdminWinCondition, countable: boolean | null];
  /** Merge into… was pressed, on the Game or a Variant (#707): the page asks for the one to merge it into. */
  merge: [target: CatalogTarget];
  /** Set Genres was pressed (#711): the page asks for them. */
  setGenres: [];
  /** Hand back to Winnies was pressed (#711). It shows once the page has written it. */
  handBack: [];
}>();

const { t } = useI18n();
const reviews = computed(() => REVIEWS.map(value => ({
  value,
  label: t(REVIEW_WORDS[value]),
})));

/**
 * A Variant's name as the page shows it and names its buttons with: the empty one is "No Variant".
 * @param winCondition the row's Variant
 * @returns its name, or the words for none
 */
function nameOf(winCondition: AdminWinCondition): string {
  return winCondition.name || t("admin.catalog.game.noWinCondition");
}

/** The Game as a name's target (#704). */
const gameTarget = computed<CatalogTarget>(() => ({ kind: "game", id: props.game.id, name: props.game.name }));

/**
 * A Variant as a name's target (#704).
 * @param winCondition the row's Variant
 * @returns what Fix name and Clear fixed name of its row act on
 */
function winConditionTarget(winCondition: AdminWinCondition): CatalogTarget {
  return { kind: "win-condition", id: winCondition.id, name: winCondition.name };
}

/**
 * A Variant as an Expected time's target (#706).
 * @param winCondition the row's Variant
 * @returns what Set Expected time and Remove Expected time of its cell act on
 */
function expectedTimeTarget(winCondition: AdminWinCondition): ExpectedTimeTarget {
  return {
    id: winCondition.id,
    name: `${props.game.name}, ${nameOf(winCondition)}`,
    seconds: winCondition.adminExpectedSeconds,
    countable: winCondition.countable,
  };
}

/**
 * What the Expected time's cell says of the Admin's time: that it is theirs, and the median beside it.
 * @param winCondition the row's Variant
 * @returns the sentence of the note, in the Admin's language
 */
function adminTimeNote(winCondition: AdminWinCondition): string {
  return winCondition.medianSeconds === null
    ? t("admin.catalog.game.adminTimeNoMedian")
    : t("admin.catalog.game.adminTime", {
        median: expectedTimeWords(winCondition.medianSeconds, winCondition.countable, t),
      });
}

/**
 * What the Countable cell says under its switch (#838): that an Admin chose it, or why Winnies' rule did.
 * @param winCondition the row's Variant
 * @returns the sentence of the note, in the Admin's language
 */
function countableNote(winCondition: AdminWinCondition): string {
  if (winCondition.adminCountable !== null)
    return t("admin.catalog.game.countableByAdmin");
  return t(winCondition.countable
    ? "admin.catalog.game.countableByCounter"
    : "admin.catalog.game.countableByNoCounter");
}

/**
 * Asks for the Game's Review, unless the last one asked is still being written.
 * @param review the Review chosen
 */
function reviewGame(review: Review) {
  if (!props.pending?.includes(props.game.id))
    emit("reviewGame", review);
}

const HEAD = "px-4 py-3 text-left text-xs [font-weight:var(--font-weight-heavy)] text-text-muted hyphens-auto";
const CELL = "px-4 py-3.5 align-middle text-sm [font-weight:var(--font-weight-strong)] text-text";
const SUBHEADING = "m-0 text-lg [font-weight:var(--font-weight-heavy)] text-text";
const SUMMARY = "m-0 text-sm [font-weight:var(--font-weight-strong)] text-text-muted";
const EMPTY = "m-0 rounded-[22px] bg-surface-sunken px-5 py-6 text-center text-sm [font-weight:var(--font-weight-strong)] text-text-muted";
</script>

<template>
  <section
    aria-labelledby="admin-game-heading"
    class="flex flex-col gap-5 rounded-(--card-radius) bg-surface px-7 py-8 shadow-raised-lg max-sm:px-4"
  >
    <div class="flex flex-col gap-3 px-4">
      <div>
        <UiButton
          href="/admin/catalog"
          variant="ghost"
          size="sm"
          icon="arrow_back"
        >
          {{ $t("admin.catalog.game.back") }}
        </UiButton>
      </div>
      <!-- A Game's name is what Owners typed: never translated -->
      <h1
        id="admin-game-heading"
        class="m-0 [font-family:var(--font-display)] text-[34px] leading-(--leading-label) [font-weight:var(--font-weight-display)] [overflow-wrap:anywhere] text-text"
      >
        {{ game.name }}
      </h1>
      <!-- Fixing the name (#704): the note says a fix holds, and only a fixed name can be cleared -->
      <p
        v-if="game.nameFixed"
        data-admin-name-fixed
        :class="SUMMARY"
      >
        {{ $t("admin.catalog.game.nameFixedNote") }}
      </p>
      <div class="flex flex-wrap gap-2">
        <UiButton
          size="sm"
          variant="secondary"
          icon="edit"
          :disabled="pending?.includes(game.id)"
          @click="emit('fixName', gameTarget)"
        >
          {{ $t("admin.catalog.game.fixName") }}
        </UiButton>
        <UiButton
          v-if="game.nameFixed"
          size="sm"
          variant="ghost"
          icon="undo"
          :disabled="pending?.includes(game.id)"
          @click="emit('clearName', gameTarget)"
        >
          {{ $t("admin.catalog.game.clearName") }}
        </UiButton>
        <UiButton
          size="sm"
          variant="secondary"
          icon="arrow_forward"
          :disabled="pending?.includes(game.id)"
          @click="emit('merge', gameTarget)"
        >
          {{ $t("admin.catalog.game.merge") }}
        </UiButton>
      </div>
      <div :data-review="game.review">
        <UiSegmented
          :model-value="game.review"
          :options="reviews"
          :label="$t('admin.catalog.game.review')"
          @update:model-value="reviewGame"
        />
      </div>
      <p
        v-if="game.review === 'rejected'"
        data-admin-rejected
        :class="SUMMARY"
      >
        {{ $t("admin.catalog.game.rejectedNote") }}
      </p>
      <!-- Its Genres (#711): what they are, who set them, and an Admin's to set or hand back -->
      <div
        data-admin-game-genres
        :data-genres-set-by="game.genresSetBy"
        class="flex flex-col gap-2"
      >
        <h2 id="admin-game-genres" :class="SUBHEADING">
          {{ $t("admin.catalog.game.genres") }}
        </h2>
        <AdminGenreList
          v-if="game.genres.length > 0"
          :genres="namedGenres(genreList, game.genres)"
        />
        <p :class="SUMMARY">
          {{ $t(game.fitsNoGenre ? "admin.catalog.game.fitsNoGenre" : GENRES_SET_BY_WORDS[game.genresSetBy]) }}
        </p>
        <div class="flex flex-wrap gap-2">
          <UiButton
            size="sm"
            variant="secondary"
            icon="sell"
            :disabled="pending?.includes(game.id)"
            @click="emit('setGenres')"
          >
            {{ $t("admin.catalog.game.setGenres") }}
          </UiButton>
          <UiButton
            v-if="game.genresSetBy === 'admin'"
            size="sm"
            variant="ghost"
            icon="undo"
            :disabled="pending?.includes(game.id)"
            @click="emit('handBack')"
          >
            {{ $t("admin.catalog.game.handBack") }}
          </UiButton>
        </div>
      </div>
    </div>

    <div class="flex flex-col gap-1.5 px-4">
      <h2 id="admin-game-win-conditions" :class="SUBHEADING">
        {{ $t("admin.catalog.game.winConditions") }}
      </h2>
      <p :class="SUMMARY">
        {{ $t("admin.catalog.game.winConditionsSummary") }}
      </p>
    </div>

    <p
      v-if="game.winConditions.length === 0"
      data-admin-empty
      :class="EMPTY"
    >
      {{ $t("admin.catalog.game.noWinConditions") }}
    </p>

    <!-- As in the list of Games: a scroll container the keys reach, for a table wider than the card below 1280px (#857). -->
    <div
      v-else
      data-admin-scroll
      role="group"
      tabindex="0"
      aria-labelledby="admin-game-win-conditions"
      class="overflow-auto rounded-[22px] focus-halo-outline"
    >
      <table class="w-full border-collapse font-body max-xl:min-w-[1200px]">
        <colgroup>
          <col class="w-[23%]">
          <col class="w-[11%]">
          <col class="w-[7%]">
          <col class="w-[7%]">
          <col class="w-[8%]">
          <col class="w-[15%]">
          <col class="w-[13%]">
          <col class="w-[16%]">
        </colgroup>
        <thead>
          <tr class="border-0 border-b-2 border-solid border-surface-sunken">
            <th scope="col" :class="HEAD">
              {{ $t("admin.catalog.game.winConditionColumns.name") }}
            </th>
            <th scope="col" :class="HEAD">
              {{ $t("admin.catalog.game.winConditionColumns.review") }}
            </th>
            <th
              scope="col"
              class="text-right"
              :class="[HEAD]"
            >
              {{ $t("admin.catalog.game.winConditionColumns.owners") }}
            </th>
            <th
              scope="col"
              class="text-right"
              :class="[HEAD]"
            >
              {{ $t("admin.catalog.game.winConditionColumns.challenges") }}
            </th>
            <th
              scope="col"
              class="text-right"
              :class="[HEAD]"
            >
              {{ $t("admin.catalog.game.winConditionColumns.countedTimes") }}
            </th>
            <th
              scope="col"
              class="text-right"
              :class="[HEAD]"
            >
              {{ $t("admin.catalog.game.winConditionColumns.expectedTime") }}
            </th>
            <th scope="col" :class="HEAD">
              <span class="inline-flex items-center gap-1.5">
                {{ $t("admin.catalog.game.winConditionColumns.countable") }}
                <UiInfoPopover
                  :label="$t('common.aboutField', { name: $t('admin.catalog.game.winConditionColumns.countable') })"
                  :text="$t('admin.catalog.game.aboutCountableText')"
                />
              </span>
            </th>
            <th scope="col" :class="HEAD">
              <span class="sr-only">{{ $t("admin.catalog.game.winConditionColumns.actions") }}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="winCondition in game.winConditions"
            :key="winCondition.id"
            data-admin-win-condition
            class="border-0 border-b-2 border-solid border-surface-sunken last:border-b-0"
          >
            <!-- A Variant's name is what Owners typed: never translated; none has the words for it -->
            <th
              scope="row"
              class="text-left [overflow-wrap:anywhere]"
              :class="[CELL, winCondition.name ? '' : 'text-text-muted italic']"
              :data-none="winCondition.name ? undefined : true"
            >
              {{ nameOf(winCondition) }}
              <span
                v-if="winCondition.nameFixed"
                data-admin-name-fixed
                class="text-xs text-text-muted"
              >
                ({{ $t("admin.catalog.game.fixedMark") }})
              </span>
            </th>
            <td
              class="whitespace-nowrap"
              :class="[CELL]"
              :data-review="winCondition.review"
            >
              {{ $t(REVIEW_WORDS[winCondition.review]) }}
            </td>
            <td class="text-right tabular-nums" :class="[CELL]">
              {{ winCondition.ownerCount }}
            </td>
            <td class="text-right tabular-nums" :class="[CELL]">
              {{ winCondition.challengeCount }}
            </td>
            <td class="text-right tabular-nums" :class="[CELL]">
              {{ winCondition.countedTimeCount }}
            </td>
            <!-- The time stays on one line; the note under it wraps, so the column keeps to its share and Variant has the most room (#857) -->
            <td
              :class="[CELL]"
              data-admin-expected
            >
              <div class="flex flex-col items-end text-right tabular-nums">
                <span class="whitespace-nowrap" :class="winCondition.expectedSeconds === null ? 'text-text-muted' : ''">
                  {{ winCondition.expectedSeconds === null
                    ? $t("admin.catalog.game.noExpectedTime")
                    : expectedTimeWords(winCondition.expectedSeconds, winCondition.countable, t) }}
                </span>
                <!-- The Admin's time is the Expected time whatever is counted; the median shows how far off it is -->
                <span
                  v-if="winCondition.adminExpectedSeconds !== null"
                  data-admin-time
                  class="text-xs text-text-muted"
                >
                  {{ adminTimeNote(winCondition) }}
                </span>
              </div>
            </td>
            <!-- Countable (#838): the Admin's choice, or Winnies' rule until they chose, with the line that says which -->
            <td
              :class="[CELL]"
              data-admin-countable
              :data-countable="winCondition.countable"
            >
              <div class="flex flex-col items-start gap-1.5">
                <div class="flex items-center gap-2">
                  <UiSwitch
                    :model-value="winCondition.countable"
                    :label="$t('admin.catalog.game.countableLabel', { game: game.name, winCondition: nameOf(winCondition) })"
                    :disabled="pending?.includes(winCondition.id)"
                    @update:model-value="emit('setCountable', winCondition, $event)"
                  />
                  <UiIconButton
                    v-if="winCondition.adminCountable !== null"
                    size="sm"
                    variant="ghost"
                    icon="undo"
                    :label="$t('admin.catalog.game.handBackCountableLabel', { game: game.name, winCondition: nameOf(winCondition) })"
                    :disabled="pending?.includes(winCondition.id)"
                    @click="emit('setCountable', winCondition, null)"
                  />
                </div>
                <span data-admin-countable-note class="max-w-[200px] text-xs text-text-muted">
                  {{ countableNote(winCondition) }}
                </span>
              </div>
            </td>
            <td :class="[CELL]">
              <div class="flex flex-wrap justify-end gap-2">
                <!-- The Expected time is set and its Admin's time removed here, the median coming back (#706) -->
                <UiIconButton
                  size="sm"
                  variant="ghost"
                  icon="timer"
                  :label="$t('admin.catalog.game.setExpectedTimeLabel', { game: game.name, winCondition: nameOf(winCondition) })"
                  :disabled="pending?.includes(winCondition.id)"
                  @click="emit('setExpectedTime', expectedTimeTarget(winCondition))"
                />
                <UiIconButton
                  v-if="winCondition.adminExpectedSeconds !== null"
                  size="sm"
                  variant="ghost"
                  icon="restart_alt"
                  :label="$t('admin.catalog.game.removeExpectedTimeLabel', { game: game.name, winCondition: nameOf(winCondition) })"
                  :disabled="pending?.includes(winCondition.id)"
                  @click="emit('removeExpectedTime', expectedTimeTarget(winCondition))"
                />
                <!-- "No Variant" keeps no name: every Challenge without a Variant text is its (#704) -->
                <template v-if="winCondition.name">
                  <UiIconButton
                    size="sm"
                    variant="ghost"
                    icon="edit"
                    :label="$t('admin.catalog.game.fixWinConditionLabel', { game: game.name, winCondition: winCondition.name })"
                    :disabled="pending?.includes(winCondition.id)"
                    @click="emit('fixName', winConditionTarget(winCondition))"
                  />
                  <UiIconButton
                    v-if="winCondition.nameFixed"
                    size="sm"
                    variant="ghost"
                    icon="undo"
                    :label="$t('admin.catalog.game.clearWinConditionLabel', { game: game.name, winCondition: winCondition.name })"
                    :disabled="pending?.includes(winCondition.id)"
                    @click="emit('clearName', winConditionTarget(winCondition))"
                  />
                </template>
                <UiIconButton
                  v-if="mergeableWinCondition(game.winConditions, winCondition)"
                  size="sm"
                  variant="ghost"
                  icon="arrow_forward"
                  :label="$t('admin.catalog.game.mergeWinConditionLabel', { game: game.name, winCondition: winCondition.name })"
                  :disabled="pending?.includes(winCondition.id)"
                  @click="emit('merge', winConditionTarget(winCondition))"
                />
                <UiButton
                  size="sm"
                  variant="won"
                  icon="check"
                  :aria-label="$t('admin.catalog.game.approveLabel', { game: game.name, winCondition: nameOf(winCondition) })"
                  :disabled="winCondition.review === 'approved' || pending?.includes(winCondition.id)"
                  @click="emit('reviewWinCondition', winCondition, 'approved')"
                >
                  {{ $t("admin.catalog.gameList.approve") }}
                </UiButton>
                <UiButton
                  size="sm"
                  variant="danger"
                  icon="close"
                  :aria-label="$t('admin.catalog.game.rejectLabel', { game: game.name, winCondition: nameOf(winCondition) })"
                  :disabled="winCondition.review === 'rejected' || pending?.includes(winCondition.id)"
                  @click="emit('reviewWinCondition', winCondition, 'rejected')"
                >
                  {{ $t("admin.catalog.gameList.reject") }}
                </UiButton>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="flex flex-col gap-1.5 px-4">
      <h2 id="admin-game-spellings" :class="SUBHEADING">
        {{ $t("admin.catalog.game.spellings") }}
      </h2>
      <p :class="SUMMARY">
        {{ $t("admin.catalog.game.spellingsSummary") }}
      </p>
    </div>

    <p
      v-if="game.spellings.length === 0"
      data-admin-empty
      :class="EMPTY"
    >
      {{ $t("admin.catalog.game.noSpellings") }}
    </p>

    <div
      v-else
      data-admin-scroll
      role="group"
      tabindex="0"
      aria-labelledby="admin-game-spellings"
      class="overflow-auto rounded-[22px] focus-halo-outline"
    >
      <table class="w-full border-collapse font-body">
        <thead>
          <tr class="border-0 border-b-2 border-solid border-surface-sunken">
            <th scope="col" :class="HEAD">
              {{ $t("admin.catalog.game.spellingColumns.spelling") }}
            </th>
            <th
              scope="col"
              class="w-0 text-right"
              :class="[HEAD]"
            >
              {{ $t("admin.catalog.game.spellingColumns.challenges") }}
            </th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="spelling in game.spellings"
            :key="spelling.spelling"
            data-admin-spelling
            class="border-0 border-b-2 border-solid border-surface-sunken last:border-b-0"
          >
            <th
              scope="row"
              class="text-left [overflow-wrap:anywhere] whitespace-pre-wrap"
              :class="[CELL]"
            >
              {{ spelling.spelling }}
            </th>
            <td class="text-right tabular-nums" :class="[CELL]">
              {{ spelling.challengeCount }}
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>
