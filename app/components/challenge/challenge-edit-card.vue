<script setup lang="ts">
import type { FaceMood } from "#shared/utils/mood";
import type { ChallengeField } from "~/utils/challenge-fields";
import type { EditChallengeForm, EditFocus } from "~/utils/edit-challenge-form";
import { MAX_CHALLENGE_TEXT_LENGTH, MAX_NOTE_LENGTH, MAX_TARGET, MIN_TARGET, TARGET_DIGITS } from "#shared/constants";
import { softCounter } from "~/utils/winnie-name";

// The edit card of frames 06b and 06c (#419; WinniesWorkspace.dc.html `data-editcard`, 03-components.md
// `challenge-row` editing): the row turned into a card with its Face, Game, Win Condition and Target, the Target's info popover (spec #629), Cancel
// and Save, and under them the Note (#581, frame 09a). Enter in a field saves, Esc cancels; in the Note Shift+Enter starts
// a new line. It only draws: the form comes in as one prop, an `editChallengeForm`
// (the product's container is `WorkspaceChallengeEditCard`), so a story renders every state from fixtures. It has no
// grip: the row being edited cannot be picked up.
//
// The focus-coloured ring is the first shadow, so it is drawn over the raised shadow and shows on all four sides; the
// raised shadow's lip shows below it (#662). The reference lists the ring last, and its lip covers the ring's bottom.
//
// Motion: the card opens with R11's `editIn`; a refused Save shakes the field it is about (R33) and puts the focus in it.
// The name's hop after a save (R12) is the row's, which is back by then.
//
// Game is a combobox (spec #213, #679, board 24c): the Catalog's games for what is typed open under it, over the Note.
// While its list is open, Enter picks the highlighted option and Esc closes the list; with no list Enter saves and Esc
// cancels, as before. On a phone the list ends above Cancel and Save. Win Condition is one too (#680): once the game
// matches a Game, that Game's Win Conditions open as the field takes the focus, unfiltered also over a text it holds,
// and typing filters them.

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
// On a phone (#673, frame 06b-phone) the keyboard's Next walks Game, Win Condition and Target, Cancel and Save ride on
// the keyboard at the card's foot, and "Enter saves, Esc cancels" is not said: a phone has neither key in sight.
const phone = usePhone();
const catalog = useCatalog();

/**
 * The Win Conditions of the game in the card's game field, which the Catalog knows or not.
 * @param text what is typed in the Win Condition field
 * @param signal aborts a request no longer wanted
 * @returns at most 8 Win Conditions
 */
function suggestWinConditions(text: string, signal: AbortSignal) {
  return catalog.winConditions(game.value, text, signal);
}

/**
 * The keyboard's Next on a phone: from a one-line field to the card's next field, in the page's order.
 * @param from the field the Enter was pressed in
 */
function focusNext(from: HTMLInputElement) {
  const fields = [
    ...card.value?.querySelectorAll<HTMLElement>("input, textarea") ?? [],
  ];
  fields[fields.indexOf(from) + 1]?.focus();
}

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
  else if (phone.value && event.key === "Enter" && !event.isComposing && event.target instanceof HTMLInputElement) {
    event.preventDefault();
    focusNext(event.target);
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
    class="relative flex flex-col gap-3.5 rounded-(--row-radius) bg-surface py-4.5 pr-5 pl-11.5 [box-shadow:0_0_0_3px_var(--color-focus),var(--shadow-raised)] max-sm:px-4"
    data-suggestions-scope
    @keydown="onKeydown"
  >
    <div class="grid grid-cols-[50px_minmax(0,1.2fr)_minmax(0,1.3fr)_190px] items-start gap-3.5 max-sm:grid-cols-1">
      <span class="flex pt-7 max-sm:hidden">
        <UiFace :mood="mood" :size="50" />
      </span>
      <UiCombobox
        ref="gameField"
        :model-value="game"
        variant="inline"
        :label="t('workspace.fields.game')"
        :list-label="t('workspace.fields.gameSuggestions')"
        :suggest="catalog.games"
        autocomplete="off"
        :enterkeyhint="phone ? 'next' : undefined"
        :counter="counterOf(game)"
        :readonly="pending"
        :error="errors.game"
        @update:model-value="form.input('game', String($event ?? ''))"
      />
      <UiCombobox
        ref="specField"
        :model-value="spec"
        variant="inline"
        kind="winCondition"
        open-on-focus
        :label="t('workspace.fields.winConditionOptional')"
        :list-label="t('workspace.fields.winConditionSuggestions')"
        :suggest="suggestWinConditions"
        :placeholder="t('workspace.fields.winConditionExample')"
        autocomplete="off"
        :enterkeyhint="phone ? 'next' : undefined"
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
        :enterkeyhint="phone ? 'next' : undefined"
        :readonly="pending"
        :error="errors.target"
        :info="t('workspace.fields.counterHint')"
        @update:model-value="form.input('target', typeof $event === 'number' ? $event : '')"
      />
      <!-- The Note under Game and Win Condition, as wide as both; the Face's column and the Target's stay empty beside it. -->
      <UiTextArea
        ref="noteField"
        :model-value="note"
        class="col-start-2 col-end-4 max-sm:col-auto"
        icon="sticky_note_2"
        :label="t('workspace.fields.noteOptional')"
        :info="t('workspace.fields.noteHint')"
        :counter="counterOf(note, MAX_NOTE_LENGTH)"
        :readonly="pending"
        :error="errors.note"
        @update:model-value="form.input('note', String($event ?? ''))"
      />
    </div>
    <!-- On a phone the actions stick to the bottom of what the keyboard leaves, and the card scrolls behind them. -->
    <div data-suggestions-floor class="flex flex-wrap items-center justify-end gap-2.5 max-sm:sticky max-sm:bottom-0 max-sm:z-2 max-sm:-mx-4 max-sm:-mb-4.5 max-sm:flex-nowrap max-sm:rounded-b-(--row-radius) max-sm:bg-surface max-sm:px-4 max-sm:pt-2.5 max-sm:pb-4.5 max-sm:[--btn-h:44px] max-sm:*:flex-1">
      <span class="mr-auto pl-16 text-xs [font-weight:var(--font-weight-heavy)] text-text-muted max-sm:hidden">{{ t("ui.keys.saveCancel") }}</span>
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
