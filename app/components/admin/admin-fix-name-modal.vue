<script setup lang="ts">
import { MAX_CHALLENGE_TEXT_LENGTH } from "#shared/constants";
import { softCounter } from "~/utils/winnie-name";

// The admin panel's fix of a Game's or a Win Condition's name (spec #654 stories 18, 21, 22 and 34, #704): one field,
// filled with the name shown now, and Save. Built from the kit on the app's modal, as the panel's edit of a Challenge
// (`admin-edit-challenge-modal.vue`); the hand-off has no admin panel (`docs/design-deviations.md`). Presentational: the
// page writes, says whether it is `pending`, and words a refusal into `error`, such as a name another Game already reads.
const props = defineProps<{
  /** The name shown now: in the title, and what the field opens with. */
  name: string;
  /** The write is in flight: "Saving…", and the field takes no typing. */
  pending?: boolean;
  /** The last write's refusal, worded, under the field. */
  error?: string;
}>();

const emit = defineEmits<{
  /** Save was pressed: the name typed, trimmed. The page closes the dialog once it is written. */
  save: [name: string];
  /** The dialog has played its leave and given the focus back. */
  closed: [];
}>();

const { t } = useI18n();
const modal = useTemplateRef("modal");
const value = ref(props.name);

/** The soft limit's counter, within 10 characters of the limit, as the Owner's edit card shows it. */
const counter = computed(() => softCounter(value.value, MAX_CHALLENGE_TEXT_LENGTH)
  ? MAX_CHALLENGE_TEXT_LENGTH
  : undefined);

defineExpose({
  open: () => {
    value.value = props.name;
    modal.value?.open();
  },
  close: () => modal.value?.close(),
});
</script>

<template>
  <UiModal
    ref="modal"
    :title="t('admin.catalog.fixName.title', { name })"
    icon="edit"
    :action-label="t('admin.catalog.fixName.action')"
    :busy-label="t('admin.catalog.fixName.busy')"
    :pending="pending"
    @action="emit('save', value.trim())"
    @closed="emit('closed')"
  >
    <div data-admin-fix-name class="flex flex-col gap-3.5 text-text">
      <UiTextInput
        :model-value="value"
        variant="inline"
        :label="t('admin.catalog.fixName.label')"
        autocomplete="off"
        autofocus
        :counter="counter"
        :readonly="pending"
        :error="error"
        :hint="t('admin.catalog.fixName.hint')"
        @update:model-value="value = String($event ?? '')"
      />
    </div>
  </UiModal>
</template>
