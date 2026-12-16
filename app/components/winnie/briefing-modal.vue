<script setup lang="ts">
import { MAX_BRIEFING_LENGTH } from "#shared/constants";

// The Briefing dialog (#766, spec #763; frames 31b and 31b-phone, `03-components.md` `briefing-dialog`): the kit's modal
// with the Sky disc and `assignment`, "Add Briefing" for a Winnie without one and "Edit Briefing" for one with it, the
// line that everyone who opens the Shared View reads it first, and the field "Briefing" with its count "n / 1000" from
// the first character, counting the text without the blanks around it as Save checks it. The text may run past 1000: the count turns Cherry and Save is refused with the field's error
// (Chris's call on the hand-off's open point). Under the field the hint, and on Edit a second one that emptying it
// removes the Briefing. Cancel and Save (`check`). Return makes a new line. On a phone it is a sheet that rides on the
// keyboard (`UiSheet`). Presentational: the text is a model, Save goes out as `save`, and the container
// (`WorkspaceBriefingModal`) gives the error and the busy state; the component tests render it without the store.
defineProps<{
  /** The Winnie has a Briefing: the dialog edits it */
  editing: boolean;
  /** The field's error: too long, or why the save failed */
  error?: string;
  /** The save is on its way */
  pending?: boolean;
}>();

const emit = defineEmits<{
  /** Save was pressed */
  save: [];
}>();

const text = defineModel<string>({ required: true });

const { t } = useI18n();
const modal = useTemplateRef("modal");
const field = useTemplateRef("field");

defineExpose({
  open: () => modal.value?.open(),
  close: () => modal.value?.close(),
  /**
   * Shakes the field once more (R33), for a refusal whose message is the one already shown.
   * @returns nothing
   */
  shake: () => field.value?.shake(),
});
</script>

<template>
  <UiModal
    ref="modal"
    :title="editing ? t('workspace.briefingModal.editTitle') : t('workspace.briefingModal.addTitle')"
    :subtitle="t('workspace.briefingModal.lead')"
    icon="assignment"
    action-icon="check"
    ready
    wide
    sheet
    :action-label="t('workspace.briefingModal.save')"
    :busy-label="t('workspace.briefingModal.busy')"
    :pending="pending"
    @action="emit('save')"
  >
    <div class="flex flex-col gap-[7px] text-text">
      <UiTextArea
        ref="field"
        v-model="text"
        :label="t('workspace.briefingModal.label')"
        :placeholder="t('workspace.briefingModal.placeholder')"
        :counter="MAX_BRIEFING_LENGTH"
        trim-count
        :error="error"
        :readonly="pending"
        tall
        autofocus
      />
      <p class="m-0 px-1.5 font-body text-sm leading-normal font-semibold text-text-muted">
        {{ t("workspace.briefingModal.hint") }}
      </p>
      <p v-if="editing" class="m-0 px-1.5 font-body text-sm leading-normal font-semibold text-text-muted">
        {{ t("workspace.briefingModal.emptyHint") }}
      </p>
    </div>
  </UiModal>
</template>
