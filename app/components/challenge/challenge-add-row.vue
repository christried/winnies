<script setup lang="ts">
import type { AddChallengeField, AddChallengeForm } from "~/utils/add-challenge-form";
import { MAX_CHALLENGE_TEXT_LENGTH, MAX_TARGET, MIN_TARGET } from "#shared/constants";
import { softCounter } from "~/utils/winnie-name";

// The add row of frame 03 (#414, 03-components.md `add-challenge-row`): always open, Game, Win Condition, the Counter
// switch that reveals Target, and Add Challenge. Enter submits; after an add the focus stays in the cleared Game. It only
// draws: the form comes in as one prop, an `addChallengeForm` (the product's container is `ChallengeList`), so a story
// renders every state from fixtures. The row when full or at the Challenge Quota is #415's, hiding it on Complete #424's.

const props = defineProps<{
  /** The form's state and actions: the product's from `ChallengeList`, a story's from fixtures. */
  form: AddChallengeForm;
}>();

// One form per row for its whole life, so its refs are read once.
const { game, spec, counter, target, errors, refused, pending } = props.form;

const m = useWinniesMotion();
const bar = useTemplateRef<HTMLElement>("bar");
const gameField = useTemplateRef("gameField");
const specField = useTemplateRef("specField");
const targetField = useTemplateRef("targetField");

const fieldOf = (field: AddChallengeField) => ({ game: gameField, spec: specField, target: targetField })[field].value;

/**
 * The soft limit's counter, within 10 characters of 80 (#172): the input draws it whenever `counter` is set.
 * @param value the text in the field
 * @returns the limit to count against, or undefined for no counter
 */
function counterOf(value: string) {
  return softCounter(value, MAX_CHALLENGE_TEXT_LENGTH)
    ? MAX_CHALLENGE_TEXT_LENGTH
    : undefined;
}

// The switch's hint (06-copy `add.placeholders`), in its tooltip.
const counterHint = computed(() => counter.value && target.value !== ""
  ? `Shows a counter like 0 / ${target.value}`
  : "Add a number to count progress");

// A refused submit puts the focus on the field it is about. The input shakes by itself when its message appears or
// changes (R33); a refusal with the same message changes nothing it sees, so that one is shaken here.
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

/** Sends the row; once added, the caret goes back to the cleared Game for the next one. */
async function submit() {
  if (await props.form.submit())
    gameField.value?.focus();
}

/** Puts the caret in Game and nudges the row (the empty state's "Add your first Challenge", WW `onFocusAdd`). */
function focus() {
  gameField.value?.focus();
  m.jelly("resp", bar.value, 0.4);
}

defineExpose({ focus });
</script>

<template>
  <form
    ref="bar"
    data-stag
    aria-label="Add Challenge"
    novalidate
    class="relative z-2 flex flex-wrap items-start gap-3 rounded-(--row-radius) bg-surface p-3 shadow-raised"
    @submit.prevent="submit()"
  >
    <UiTextInput
      ref="gameField"
      :model-value="game"
      class="min-w-[140px] flex-[1.1]"
      label="Game"
      hide-label
      placeholder="Game"
      autocomplete="off"
      :counter="counterOf(game)"
      :readonly="pending"
      :error="errors.game"
      @update:model-value="form.input('game', String($event ?? ''))"
    />
    <UiTextInput
      ref="specField"
      :model-value="spec"
      class="min-w-[140px] flex-[1.5]"
      label="Win Condition"
      hide-label
      placeholder="Win Condition (optional)"
      autocomplete="off"
      :counter="counterOf(spec)"
      :readonly="pending"
      :error="errors.spec"
      @update:model-value="form.input('spec', String($event ?? ''))"
    />
    <div class="flex h-(--input-h) flex-none items-center gap-2 text-xs [font-weight:var(--font-weight-heavy)] text-text-muted">
      <UiTooltip :text="counterHint">
        <template #default="{ trigger }">
          <UiSwitch
            v-bind="trigger"
            :model-value="counter"
            label="Counter"
            :disabled="pending"
            @update:model-value="form.setCounter($event)"
          />
        </template>
      </UiTooltip>
      <span aria-hidden="true">Counter</span>
    </div>
    <UiTextInput
      v-if="counter"
      ref="targetField"
      :model-value="target"
      class="w-45! flex-none"
      variant="number"
      label="Target"
      hide-label
      placeholder="Target (optional)"
      :min="MIN_TARGET"
      :max="MAX_TARGET"
      :readonly="pending"
      :error="errors.target"
      @update:model-value="form.input('target', typeof $event === 'number' ? $event : '')"
    />
    <UiButton
      type="submit"
      variant="pinned"
      icon="add"
      class="flex-none"
      :busy="pending"
    >
      Add Challenge
    </UiButton>
  </form>
</template>
