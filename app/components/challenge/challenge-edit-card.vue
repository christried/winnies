<script setup lang="ts">
import type { FaceMood } from "#shared/utils/mood";
import type { ChallengeField } from "~/utils/challenge-fields";
import type { EditChallengeForm, EditFocus } from "~/utils/edit-challenge-form";
import { MAX_CHALLENGE_TEXT_LENGTH, MAX_NOTE_LENGTH, MAX_TARGET, MIN_TARGET, TARGET_DIGITS } from "#shared/constants";
import { softCounter } from "~/utils/winnie-name";

// The edit card of frames 06b and 06c (#419; WinniesWorkspace.dc.html `data-editcard`, 03-components.md
// `challenge-row` editing): the row turned into a card with its Face, Game, Win Condition and Target, the hint, Cancel
// and Save, and under them the Note (#581, frame 09a). Enter in a field saves, Esc cancels; in the Note Shift+Enter starts
// a new line. It only draws: the form comes in as one prop, an `editChallengeForm`
// (the product's container is `WorkspaceChallengeEditCard`), so a story renders every state from fixtures. It has no
// grip: the row being edited cannot be picked up.
//
// Motion: the card opens with R11's `editIn`; a refused Save shakes the field it is about (R33) and puts the focus in it.
// The name's hop after a save (R12) is the row's, which is back by then.

const props = withDefaults(defineProps<{
  /** The form's state and actions: the product's from its container, a story's from fixtures. */
  form: EditChallengeForm;
  /** The Face's Mood, as the row showed it */
  mood: FaceMood;
  /** The field that takes the focus on opening: Game (Edit, a click on the game), Target (Add counter) or Note (Add note, Edit note). */
  focus?: EditFocus;
}>(), { focus: "game" });

const emit = defineEmits<{
  /** Saved, or nothing to save: the caller closes the card. */
  saved: [];
  /** Cancel or Esc: the caller closes the card and nothing is saved. */
  cancel: [];
}>();

// One form per card for its whole life, so its refs are read once.
const { game, spec, note, target, errors, refused, pending } = props.form;

const { t } = useI18n();
const m = useWinniesMotion();
const card = useTemplateRef<HTMLElement>("card");
const gameField = useTemplateRef("gameField");
const specField = useTemplateRef("specField");
const targetField = useTemplateRef("targetField");
const noteField = useTemplateRef("noteField");

/**
 * The field a refusal or the opening is about.
 * @param field the form's name for it
 * @returns the field's component, once mounted
 */
function fieldOf(field: ChallengeField) {
  return ({
    game: gameField,
    spec: specField,
    target: targetField,
    note: noteField,
  })[field].value;
}

/**
 * The soft limit's counter, within 10 characters of the limit, as on the add row (#414).
 * @param value the text in the field
 * @param limit the field's limit: 80, or the Note's 200
 * @returns the limit to count against, or undefined for no counter
 */
function counterOf(value: string, limit = MAX_CHALLENGE_TEXT_LENGTH) {
  return softCounter(value, limit)
    ? limit
    : undefined;
}

// The Target's hint (06-copy `add.placeholders`), until a message takes its place.
const targetHint = computed(() => target.value === ""
  ? t("workspace.fields.counterHint")
  : t("workspace.fields.counterLike", { target: target.value }));

onMounted(() => {
  m.editIn(card.value);
  const field = fieldOf(props.focus);
  field?.focus();
  if (props.focus === "game")
    field?.select();
});

// A refused Save puts the focus on the field it is about. The input shakes by itself when its message appears or changes
// (R33); a refusal with the same message changes nothing it sees, so that one is shaken here.
watch(() => {
  const r = refused.value;
  return [r, r && errors.value[r.field]] as const;
}, async ([r, message], [before, previousMessage]) => {
  if (!r || r === before)
    return;
  await nextTick();
  const field = fieldOf(r.field);
  field?.focus();
  if (message && message === previousMessage)
    field?.shake();
});

/** Sends the card; the caller closes it once saved. A failure leaves it open with what was typed. */
async function save() {
  if (await props.form.submit())
    emit("saved");
}

/**
 * Whether Enter saves: in a one-line field always, in the Note only without Shift (Shift+Enter is a new line there), and
 * never while an input method is still composing what the Enter confirms.
 * @param event the key pressed inside the card
 * @returns true when the key is a saving Enter
 */
function savesOn(event: KeyboardEvent) {
  if (event.key !== "Enter" || event.isComposing)
    return false;
  if (event.target instanceof HTMLInputElement)
    return true;
  return event.target instanceof HTMLTextAreaElement && !event.shiftKey;
}

/**
 * Enter in a field saves; Esc anywhere in the card cancels, and goes no further (an open menu or modal behind it).
 * @param event the key pressed inside the card
 */
function onKeydown(event: KeyboardEvent) {
  if (event.key === "Escape") {
    event.stopPropagation();
    emit("cancel");
  }
  else if (savesOn(event)) {
    event.preventDefault();
    void save();
  }
}
</script>

<template>
  <div
    ref="card"
    data-editcard
    role="group"
    :aria-label="t('workspace.edit.label')"
    class="relative flex flex-col gap-3.5 rounded-(--row-radius) bg-surface py-4.5 pr-5 pl-11.5 [box-shadow:var(--shadow-raised),0_0_0_3px_var(--color-focus)] max-sm:px-4"
    @keydown="onKeydown"
  >
    <div class="grid grid-cols-[50px_minmax(0,1.2fr)_minmax(0,1.3fr)_190px] items-start gap-3.5 max-sm:grid-cols-1">
      <span class="flex pt-7 max-sm:hidden">
        <UiFace :mood="mood" :size="50" />
      </span>
      <UiTextInput
        ref="gameField"
        :model-value="game"
        variant="inline"
        :label="t('workspace.fields.game')"
        autocomplete="off"
        :counter="counterOf(game)"
        :readonly="pending"
        :error="errors.game"
        @update:model-value="form.input('game', String($event ?? ''))"
      />
      <UiTextInput
        ref="specField"
        :model-value="spec"
        variant="inline"
        :label="t('workspace.fields.winConditionOptional')"
        :placeholder="t('workspace.fields.winConditionExample')"
        autocomplete="off"
        :counter="counterOf(spec)"
        :readonly="pending"
        :error="errors.spec"
        @update:model-value="form.input('spec', String($event ?? ''))"
      />
      <UiTextInput
        ref="targetField"
        :model-value="target"
        class="w-full!"
        variant="number"
        :digits="TARGET_DIGITS"
        :label="t('workspace.fields.target')"
        :min="MIN_TARGET"
        :max="MAX_TARGET"
        :readonly="pending"
        :error="errors.target"
        :hint="targetHint"
        @update:model-value="form.input('target', typeof $event === 'number' ? $event : '')"
      />
      <!-- The Note under Game and Win Condition, as wide as both; the Face's column and the Target's stay empty beside it. -->
      <UiTextArea
        ref="noteField"
        :model-value="note"
        class="col-start-2 col-end-4 max-sm:col-auto"
        icon="sticky_note_2"
        :label="t('workspace.fields.noteOptional')"
        :placeholder="t('workspace.fields.noteHint')"
        :hint="t('workspace.fields.noteNewLine')"
        :counter="counterOf(note, MAX_NOTE_LENGTH)"
        :readonly="pending"
        :error="errors.note"
        @update:model-value="form.input('note', String($event ?? ''))"
      />
    </div>
    <div class="flex flex-wrap items-center justify-end gap-2.5">
      <span class="mr-auto pl-16 text-xs [font-weight:var(--font-weight-heavy)] text-text-muted max-sm:pl-0">{{ t("ui.keys.saveCancel") }}</span>
      <UiButton :disabled="pending" @click="emit('cancel')">
        {{ t("workspace.edit.cancel") }}
      </UiButton>
      <UiButton
        variant="primary"
        icon="check"
        :busy="pending"
        @click="save"
      >
        {{ t("workspace.edit.save") }}
      </UiButton>
    </div>
  </div>
</template>
