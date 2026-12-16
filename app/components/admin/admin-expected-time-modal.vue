<script setup lang="ts">
import { expectedTimeSeconds, HOURS_DIGITS, MAX_HOURS, MINUTES_DIGITS, splitExpectedTime } from "~/utils/admin-expected-time";

// The admin panel's Expected time of a Variant (spec #654 stories 60 to 62, #706): hours and minutes, whole
// minutes from 1 minute to 999 hours, opening with the time an Admin set now. Built from the kit on the app's modal, as
// the fix of a name (`admin-fix-name-modal.vue`); the hand-off has no admin panel (`docs/design-deviations.md`).
// Presentational: a time out of range is refused here, under the fields, and the page writes, says whether it is
// `pending`, and words the server's refusal into `error`. A Countable Variant's time is for one Unit of its Counter
// (ADR 0016, #838), which the hint says.
const props = defineProps<{
  /** The Game's and the Variant's name, in the title. */
  name: string;
  /** The Admin's time now in seconds, what the fields open with; none opens them empty. */
  seconds: number | null;
  /** Whether the Variant is Countable: the time is then for one Unit. */
  countable?: boolean;
  /** The write is in flight: "Saving…", and the fields take no typing. */
  pending?: boolean;
  /** The last write's refusal, worded, under the fields. */
  error?: string;
}>();

const emit = defineEmits<{
  /** Save was pressed with a time in range: its seconds. The page closes the dialog once it is written. */
  save: [seconds: number];
  /** The dialog has played its leave and given the focus back. */
  closed: [];
}>();

const { t } = useI18n();
const modal = useTemplateRef("modal");
const hours = ref<number | "">("");
const minutes = ref<number | "">("");
/** The refusal of a time out of range, before anything is written. */
const refused = ref(false);

/** Fills the fields with the time the Admin set now, or empties them. */
function fill() {
  const { hours: h, minutes: m } = props.seconds === null
    ? { hours: "" as const, minutes: "" as const }
    : splitExpectedTime(props.seconds);
  hours.value = h;
  minutes.value = m;
  refused.value = false;
}

/** Saves a time in range, and refuses one that is not under the fields. */
function save() {
  const seconds = expectedTimeSeconds(hours.value, minutes.value);
  refused.value = seconds === null;
  if (seconds !== null)
    emit("save", seconds);
}

const message = computed(() => refused.value
  ? t("errors.fields.expectedTimeOutOfRange")
  : props.error);

/**
 * What a field hands to its model: a number, or empty.
 * @param value the field's value
 * @returns the number, or `""`
 */
function numberOf(value: unknown): number | "" {
  refused.value = false;
  return typeof value === "number"
    ? value
    : "";
}

fill();

defineExpose({
  open: () => {
    fill();
    modal.value?.open();
  },
  close: () => modal.value?.close(),
});
</script>

<template>
  <UiModal
    ref="modal"
    :title="t('admin.catalog.expectedTime.title', { name })"
    icon="timer"
    :action-label="t('admin.catalog.expectedTime.action')"
    :busy-label="t('admin.catalog.expectedTime.busy')"
    :pending="pending"
    @action="save"
    @closed="emit('closed')"
  >
    <div data-admin-expected-time class="flex flex-col gap-3.5 text-text">
      <div class="flex flex-wrap items-start gap-x-6 gap-y-3.5">
        <!-- One refusal for the pair, under the first field, which may run as wide as the dialog's body -->
        <UiTextInput
          :model-value="hours"
          variant="number"
          :digits="HOURS_DIGITS"
          :label="t('admin.catalog.expectedTime.hours')"
          :min="0"
          :max="MAX_HOURS"
          autofocus
          :readonly="pending"
          :error="message"
          class="[--message-w:22rem]"
          @update:model-value="hours = numberOf($event)"
        />
        <UiTextInput
          :model-value="minutes"
          variant="number"
          :digits="MINUTES_DIGITS"
          :label="t('admin.catalog.expectedTime.minutes')"
          :min="0"
          :max="59"
          :readonly="pending"
          @update:model-value="minutes = numberOf($event)"
        />
      </div>
      <p class="m-0 text-sm [font-weight:var(--font-weight-strong)] text-text-muted">
        {{ t(countable ? 'admin.catalog.expectedTime.hintPerUnit' : 'admin.catalog.expectedTime.hint') }}
      </p>
    </div>
  </UiModal>
</template>
