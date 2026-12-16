<script setup lang="ts">
import type { AdminChallengeForm } from "~/utils/admin-challenge-form";
import { MAX_CHALLENGE_TEXT_LENGTH, MAX_NOTE_LENGTH, MAX_TARGET, MIN_TARGET, TARGET_DIGITS } from "#shared/constants";
import { softCounter } from "~/utils/winnie-name";

// The admin panel's edit of a Challenge (#585, spec #566 story 37): its game, Variant, Note, Target and Won in one
// dialog, built from the kit on the app's modal. The hand-off has no admin panel (`docs/design-deviations.md`). It only
// draws: the form comes in as one prop, an `adminChallengeForm`, so a component test renders it from fixtures. Save sends the
// form; once it saved, or had nothing to save, the caller closes the dialog.
const props = defineProps<{
  /** The form's state and actions. */
  form: AdminChallengeForm;
  /** The Challenge's game as stored, in the title. */
  game: string;
}>();

const emit = defineEmits<{
  /** Saved, or nothing to save: the caller closes the dialog. */
  saved: [];
  /** The dialog has played its leave and given the focus back. */
  closed: [];
}>();

// One form per dialog for its whole life, so its refs are read once.
const { game: gameValue, spec, note, target, won, errors, refused, pending } = props.form;

const { t } = useI18n();
const modal = useTemplateRef("modal");
const gameField = useTemplateRef("gameField");
const specField = useTemplateRef("specField");
const targetField = useTemplateRef("targetField");
const noteField = useTemplateRef("noteField");

/**
 * The soft limit's counter, within 10 characters of the limit, as the Owner's edit card shows it.
 * @param value the text in the field
 * @param limit the field's limit
 * @returns the limit to count against, or undefined for no counter
 */
function counterOf(value: string, limit = MAX_CHALLENGE_TEXT_LENGTH) {
  return softCounter(value, limit)
    ? limit
    : undefined;
}

// A refused Save puts the focus on the field it is about; the field shakes by itself when its message appears.
watch(refused, async (r) => {
  if (!r)
    return;
  await nextTick();
  ({
    game: gameField,
    spec: specField,
    target: targetField,
    note: noteField,
  })[r.field].value?.focus();
});

/** Sends the form; the caller closes the dialog once saved. A failure leaves it open with what was typed. */
async function save() {
  if (await props.form.submit())
    emit("saved");
}

defineExpose({
  open: () => modal.value?.open(),
  close: () => modal.value?.close(),
});
</script>

<template>
  <UiModal
    ref="modal"
    :title="t('admin.winnie.edit.title', { game })"
    icon="edit"
    :action-label="t('admin.winnie.edit.action')"
    :busy-label="t('admin.winnie.edit.busy')"
    :pending="pending"
    wide
    @action="save"
    @closed="emit('closed')"
  >
    <div data-admin-edit class="flex flex-col gap-3.5 text-text">
      <UiTextInput
        ref="gameField"
        :model-value="gameValue"
        variant="inline"
        :label="t('workspace.fields.game')"
        autocomplete="off"
        autofocus
        :counter="counterOf(gameValue)"
        :readonly="pending"
        :error="errors.game"
        @update:model-value="form.input('game', String($event ?? ''))"
      />
      <UiTextInput
        ref="specField"
        :model-value="spec"
        variant="inline"
        :label="t('workspace.fields.winConditionOptional')"
        autocomplete="off"
        :counter="counterOf(spec)"
        :readonly="pending"
        :error="errors.spec"
        @update:model-value="form.input('spec', String($event ?? ''))"
      />
      <UiTextArea
        ref="noteField"
        :model-value="note"
        icon="sticky_note_2"
        :label="t('workspace.fields.noteOptional')"
        :counter="counterOf(note, MAX_NOTE_LENGTH)"
        :readonly="pending"
        :error="errors.note"
        @update:model-value="form.input('note', String($event ?? ''))"
      />
      <div class="flex flex-wrap items-start gap-x-6 gap-y-3.5">
        <UiTextInput
          ref="targetField"
          :model-value="target"
          variant="number"
          :digits="TARGET_DIGITS"
          :label="t('workspace.fields.target')"
          :min="MIN_TARGET"
          :max="MAX_TARGET"
          :readonly="pending"
          :error="errors.target"
          :info="t('workspace.fields.counterHint')"
          @update:model-value="form.input('target', typeof $event === 'number' ? $event : '')"
        />
        <div class="flex min-w-0 flex-1 flex-col gap-2">
          <!-- The switch's own name is the same word: this one is for the eye. -->
          <span aria-hidden="true" class="text-sm [font-weight:var(--font-weight-heavy)] text-text">
            {{ t('admin.winnie.edit.won') }}
          </span>
          <UiSwitch
            v-model="won"
            :label="t('admin.winnie.edit.won')"
            :disabled="pending"
          />
          <p class="m-0 text-sm [font-weight:var(--font-weight-strong)] text-text-muted">
            {{ t('admin.winnie.edit.wonHint') }}
          </p>
        </div>
      </div>
    </div>
  </UiModal>
</template>
