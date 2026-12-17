<script lang="ts" setup>
import type { TimeCheckResult } from "#shared/constants";
import type { AdminTimeCheck } from "#shared/utils/admin-catalog";
import type { HoursAndMinutes, TimeCheckCorrection } from "~/utils/admin-time-check";
import type { MessageKey } from "~/utils/translate";
import { MAX_COUNT } from "#shared/constants";
import { secondsPerUnit, unitsOf } from "#shared/utils/expected-time";
import { formatChallengeDuration } from "#shared/utils/timer";
import { expectedTimeWords, HOURS_DIGITS, MAX_HOURS, MINUTES_DIGITS, splitExpectedTime } from "~/utils/admin-expected-time";
import { correctedSeconds, correctedUnits, rowExpectedSeconds, TIME_HOURS_DIGITS, UNITS_DIGITS } from "~/utils/admin-time-check";

// One row of the Time checks (spec #808 stories 12 to 19, #839): what its Owner typed, the Catalog's names, its time and
// Counter, and the fields an Admin corrects it in before one press: the time in hours and minutes, the Units, and the
// Variant's Expected time, with the time per Unit that would count. A Challenge without a Counter is one Unit (ADR 0016,
// story 22): its row has no Units to correct, and the server refuses others. Counts hands the corrections to the page, which
// saves them; Doesn't count discards them. The fields are the row's own, opened with the Challenge's time and Units and
// an empty Expected time, which leaves it as it is; the list keys a row by the time and Variant it was loaded with, so a
// row read again opens afresh. A check given shows in place of the buttons, the fields giving way to what was saved.
const props = defineProps<{
  /** The row's Time check, as the list was read. */
  timeCheck: AdminTimeCheck;
  /** The check given since the list was read; none while it waits. */
  given?: TimeCheckResult;
  /** The check is being given: the buttons wait and the fields take no typing. */
  pending?: boolean;
}>();

const emit = defineEmits<{
  /** Counts, with the row's corrections, or Doesn't count was pressed. The row changes only once the page has given it. */
  check: [timeCheck: AdminTimeCheck, result: TimeCheckResult, correction?: TimeCheckCorrection];
}>();

const { t } = useI18n();

const time = ref<HoursAndMinutes>(splitExpectedTime(props.timeCheck.seconds));
const units = ref<number | "">(unitsOf(props.timeCheck));
const expected = ref<HoursAndMinutes>({ hours: "", minutes: "" });
/** Counts was pressed with a field out of range: its message shows until it is typed in. */
const refused = ref({ time: false, units: false, expected: false });

const seconds = computed(() => correctedSeconds(time.value, props.timeCheck.seconds));
const unitCount = computed(() => correctedUnits(units.value));
const perUnit = computed(() => seconds.value === null || unitCount.value === null
  ? null
  : secondsPerUnit(seconds.value, unitCount.value));

/**
 * A Variant's text or name as the row shows it and names its controls with: none has the words for it.
 * @param text what the Owner typed, or the Catalog's name
 * @returns the text, or the words for none
 */
function winConditionText(text: string): string {
  return text.trim() || t("admin.catalog.timeCheckList.noWinCondition");
}

/** The values of the names of the row's controls: the game and the Variant as the Owner typed them. */
const named = computed(() => ({
  game: props.timeCheck.game.trim(),
  winCondition: winConditionText(props.timeCheck.spec),
}));

/**
 * What a field hands to its model: a number, or empty. Typing takes back a refusal of its field.
 * @param value the field's value
 * @param field which refusal it takes back
 * @returns the number, or `""`
 */
function numberOf(value: unknown, field: keyof typeof refused.value): number | "" {
  refused.value = { ...refused.value, [field]: false };
  return typeof value === "number"
    ? value
    : "";
}

/** Counts: the corrections, when every field is in range; else the refusals under the fields out of range. */
function counts() {
  const expectedSeconds = rowExpectedSeconds(expected.value);
  refused.value = {
    time: seconds.value === null,
    units: unitCount.value === null,
    expected: expectedSeconds === null,
  };
  if (seconds.value === null || unitCount.value === null || expectedSeconds === null)
    return;
  emit("check", props.timeCheck, "counts", {
    seconds: seconds.value,
    units: unitCount.value,
    ...(expectedSeconds !== undefined && { expectedSeconds }),
  });
}

/** Doesn't count: the corrections go, and the row shows the Challenge's own again. */
function doesntCount() {
  time.value = splitExpectedTime(props.timeCheck.seconds);
  units.value = unitsOf(props.timeCheck);
  expected.value = { hours: "", minutes: "" };
  refused.value = { time: false, units: false, expected: false };
  emit("check", props.timeCheck, "doesnt-count");
}

const RESULT_WORDS: Record<TimeCheckResult, MessageKey> = {
  "counts": "admin.catalog.timeCheckList.counts",
  "doesnt-count": "admin.catalog.timeCheckList.doesntCount",
};

const CELL = "px-4 py-3.5 align-middle text-sm [font-weight:var(--font-weight-strong)] text-text";
// A cell with controls keeps them at its foot, so every field and button of the row stands on one line, at the small
// button's height (#857).
const CONTROL_CELL = "px-4 py-3.5 align-bottom text-sm [font-weight:var(--font-weight-strong)] text-text";
const SECOND_LINE = "text-xs text-text-muted";
const NONE = "italic";
const FIELDS = "mt-1.5 flex items-start justify-end gap-1";
const COLON = "leading-(--input-h) text-text-muted";
</script>

<template>
  <tr
    data-admin-time-check
    :data-result="given"
    class="border-0 border-b-2 border-solid border-surface-sunken [--input-h:var(--btn-h-sm)] last:border-b-0"
  >
    <!-- What the Owner typed and the Catalog's names: never translated; none has the words for it -->
    <th
      scope="row"
      class="text-left [overflow-wrap:anywhere]"
      :class="[CELL]"
    >
      <span class="block">{{ timeCheck.game }}</span>
      <span
        class="block"
        :class="[SECOND_LINE, timeCheck.spec.trim() ? '' : NONE]"
      >{{ winConditionText(timeCheck.spec) }}</span>
    </th>
    <td class="[overflow-wrap:anywhere]" :class="[CELL]">
      <span class="block">{{ timeCheck.gameName }}</span>
      <span
        class="block"
        :class="[SECOND_LINE, timeCheck.winConditionName ? '' : NONE]"
      >{{ winConditionText(timeCheck.winConditionName) }}</span>
    </td>
    <!-- The Challenge's time, and under it the hours and minutes it counts with -->
    <td class="text-right whitespace-nowrap tabular-nums" :class="[CONTROL_CELL]">
      <span data-admin-loaded class="block">{{ formatChallengeDuration(timeCheck.seconds, true) }}</span>
      <span
        v-if="given === 'counts' && seconds !== timeCheck.seconds"
        data-admin-counted
        class="block"
        :class="[SECOND_LINE]"
      >{{ formatChallengeDuration(seconds ?? timeCheck.seconds, true) }}</span>
      <span
        v-if="!given"
        data-admin-fields
        :class="FIELDS"
      >
        <UiTextInput
          :model-value="time.hours"
          variant="number"
          hide-label
          :digits="TIME_HOURS_DIGITS"
          :label="t('admin.catalog.timeCheckList.hoursLabel', named)"
          :min="0"
          :readonly="pending"
          :error="refused.time ? t('admin.catalog.timeCheckList.timeOutOfRange') : undefined"
          class="[--message-w:12rem]"
          @update:model-value="time = { ...time, hours: numberOf($event, 'time') }"
        />
        <span aria-hidden="true" :class="COLON">:</span>
        <UiTextInput
          :model-value="time.minutes"
          variant="number"
          hide-label
          :digits="MINUTES_DIGITS"
          :label="t('admin.catalog.timeCheckList.minutesLabel', named)"
          :min="0"
          :max="59"
          :readonly="pending"
          @update:model-value="time = { ...time, minutes: numberOf($event, 'time') }"
        />
      </span>
    </td>
    <td
      class="text-right whitespace-nowrap tabular-nums"
      :class="[CELL, timeCheck.target > 0 ? '' : 'text-text-muted']"
    >
      {{ timeCheck.target > 0
        ? $t("admin.catalog.timeCheckList.counter", { count: timeCheck.count, target: timeCheck.target })
        : $t("admin.catalog.timeCheckList.noCounter") }}
    </td>
    <!-- The Units it counts with, a field until the check is given; without a Counter its one Unit -->
    <td class="text-right whitespace-nowrap tabular-nums" :class="[CONTROL_CELL]">
      <span v-if="given || timeCheck.target === 0" class="block">{{ unitCount ?? unitsOf(timeCheck) }}</span>
      <span v-else class="flex justify-end">
        <UiTextInput
          :model-value="units"
          variant="number"
          hide-label
          :digits="UNITS_DIGITS"
          :label="t('admin.catalog.timeCheckList.unitsLabel', named)"
          :min="1"
          :max="MAX_COUNT"
          :readonly="pending"
          :error="refused.units ? t('admin.catalog.timeCheckList.unitsOutOfRange', { max: MAX_COUNT }) : undefined"
          class="[--message-w:12rem]"
          @update:model-value="units = numberOf($event, 'units')"
        />
      </span>
    </td>
    <!-- The time per Unit that would count -->
    <td
      data-admin-per-unit
      class="text-right whitespace-nowrap tabular-nums"
      :class="[CELL, perUnit === null ? 'text-text-muted' : '']"
    >
      {{ perUnit === null
        ? $t("admin.catalog.timeCheckList.noTimePerUnit")
        : formatChallengeDuration(perUnit, true) }}
    </td>
    <!-- The Variant's Expected time, and under it the hours and minutes that set it; empty leaves it as it is -->
    <td
      class="text-right whitespace-nowrap tabular-nums"
      :class="[CONTROL_CELL]"
    >
      <span
        data-admin-expected
        class="block"
        :class="[timeCheck.expectedSeconds === null ? 'text-text-muted' : '']"
      >{{ timeCheck.expectedSeconds === null
        ? $t("admin.catalog.timeCheckList.noExpectedTime")
        : expectedTimeWords(timeCheck.expectedSeconds, timeCheck.countable, t) }}</span>
      <span
        v-if="!given"
        data-admin-fields
        :class="FIELDS"
      >
        <UiTextInput
          :model-value="expected.hours"
          variant="number"
          hide-label
          :digits="HOURS_DIGITS"
          :label="t('admin.catalog.timeCheckList.expectedHoursLabel', named)"
          :min="0"
          :max="MAX_HOURS"
          :readonly="pending"
          :error="refused.expected ? t('errors.fields.expectedTimeOutOfRange') : undefined"
          class="[--message-w:12rem]"
          @update:model-value="expected = { ...expected, hours: numberOf($event, 'expected') }"
        />
        <span aria-hidden="true" :class="COLON">:</span>
        <UiTextInput
          :model-value="expected.minutes"
          variant="number"
          hide-label
          :digits="MINUTES_DIGITS"
          :label="t('admin.catalog.timeCheckList.expectedMinutesLabel', named)"
          :min="0"
          :max="59"
          :readonly="pending"
          @update:model-value="expected = { ...expected, minutes: numberOf($event, 'expected') }"
        />
      </span>
    </td>
    <td class="text-right tabular-nums" :class="[CELL]">
      {{ timeCheck.countedTimeCount }}
    </td>
    <td :class="[CONTROL_CELL]">
      <div class="flex flex-wrap items-center justify-end gap-2">
        <UiButton
          size="sm"
          variant="ghost"
          icon="arrow_forward"
          :href="`/admin/winnies/${timeCheck.winnieId}`"
          :aria-label="$t('admin.catalog.timeCheckList.openWinnieLabel', named)"
        >
          {{ $t("admin.catalog.timeCheckList.openWinnie") }}
        </UiButton>
        <!-- The check given, said once it is: the buttons it was given with are gone -->
        <span
          v-if="given"
          role="status"
          data-admin-given
          class="inline-flex items-center gap-1.5 whitespace-nowrap"
        >
          <UiIcon
            :name="given === 'counts' ? 'check' : 'close'"
            size="sm"
          />
          {{ $t(RESULT_WORDS[given]) }}
        </span>
        <template v-else>
          <UiButton
            size="sm"
            variant="won"
            icon="check"
            :aria-label="$t('admin.catalog.timeCheckList.countsLabel', named)"
            :disabled="pending"
            @click="counts"
          >
            {{ $t("admin.catalog.timeCheckList.counts") }}
          </UiButton>
          <UiButton
            size="sm"
            variant="danger"
            icon="close"
            :aria-label="$t('admin.catalog.timeCheckList.doesntCountLabel', named)"
            :disabled="pending"
            @click="doesntCount"
          >
            {{ $t("admin.catalog.timeCheckList.doesntCount") }}
          </UiButton>
        </template>
      </div>
    </td>
  </tr>
</template>
