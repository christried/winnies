<script setup lang="ts">
import type { AddChallengeForm } from "~/utils/add-challenge-form";
import type { ChallengeField } from "~/utils/challenge-fields";
import { MAX_CHALLENGE_TEXT_LENGTH, MAX_CHALLENGES_PER_WINNIE, MAX_TARGET, MIN_TARGET } from "#shared/constants";
import { softCounter } from "~/utils/winnie-name";

// The add row of frame 03 (#414, 03-components.md `add-challenge-row`): always open, Game, Win Condition, the Counter
// switch with Target to its left, and Add Challenge. Enter submits; after an add the focus stays in the cleared Game. It only
// draws: the form comes in as one prop, an `addChallengeForm` (the product's container is `ChallengeList`), so a story
// renders every state from fixtures. Hiding it on Complete is #424's.
//
// Full (#415, frame 09, WW "locked"): at 50 Challenges the row is locked. Its fields are disabled, `aria-disabled` and
// skipped by Tab (07-accessibility: only the explanation's link stays focusable), Add Challenge shows `lock`, and the
// line under it says why, with a link that asks the caller to open Create Winnie. The bar itself is not `aria-disabled`
// as WW's is: that state reaches every descendant, the link too. The Counter switch is not drawn, as frame 09 draws
// none. The Challenge Quota never locks the row: its refusal is the row's message under the fields, and the typed text
// stays.
//
// Target (#502): its place is held while the Counter is off (invisible and inert), so switching it on moves nothing. Its
// well is two digits wide and grows with the number. The gap above the row clears the Winnie card's lip (12px).

const props = withDefaults(defineProps<{
  /** The form's state and actions: the product's from `ChallengeList`, a story's from fixtures. */
  form: AddChallengeForm;
  /** The Winnie holds 50 Challenges: the row is locked. */
  full?: boolean;
}>(), { full: false });

defineEmits<{
  /** "start a new Winnie" was pressed: the caller opens Create Winnie. */
  create: [];
}>();

// One form per row for its whole life, so its refs are read once.
const { game, spec, counter, target, errors, quota, refused, pending } = props.form;

const m = useWinniesMotion();
const bar = useTemplateRef<HTMLElement>("bar");
const gameField = useTemplateRef("gameField");
const specField = useTemplateRef("specField");
const targetField = useTemplateRef("targetField");

// The Target's well: two digits wide, growing to the largest Target's.
const TARGET_DIGITS = { min: 2, max: String(MAX_TARGET).length };

const fieldOf = (field: ChallengeField) => ({ game: gameField, spec: specField, target: targetField })[field].value;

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
    class="relative z-2 mt-3 flex flex-col gap-2.5 rounded-(--row-radius) bg-surface p-3 shadow-raised"
    :class="full && 'pb-3.5'"
    @submit.prevent="full || submit()"
  >
    <div class="flex flex-wrap items-start gap-3">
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
        :disabled="full"
        :aria-disabled="full ? 'true' : undefined"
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
        :disabled="full"
        :aria-disabled="full ? 'true' : undefined"
        :error="errors.spec"
        @update:model-value="form.input('spec', String($event ?? ''))"
      />
      <UiTextInput
        v-if="!full"
        ref="targetField"
        :model-value="target"
        class="flex-none [--message-w:16rem]"
        :class="!counter && 'invisible'"
        :inert="!counter"
        variant="number"
        :digits="TARGET_DIGITS"
        label="Target"
        hide-label
        placeholder="Target"
        :min="MIN_TARGET"
        :max="MAX_TARGET"
        :readonly="pending"
        :error="errors.target"
        @update:model-value="form.input('target', typeof $event === 'number' ? $event : '')"
      />
      <div v-if="!full" class="flex h-(--input-h) flex-none items-center gap-2 text-xs [font-weight:var(--font-weight-heavy)] text-text-muted">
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
      <UiButton
        type="submit"
        :variant="full ? 'secondary' : 'pinned'"
        :icon="full ? 'lock' : 'add'"
        class="flex-none"
        :busy="pending"
        :disabled="full"
      >
        Add Challenge
      </UiButton>
    </div>
    <UiFieldMessage
      v-if="quota && !full"
      variant="error"
      class="mt-0!"
    >
      {{ quota }}
    </UiFieldMessage>
    <p
      v-if="full"
      class="m-0 flex items-center gap-2 pl-4.5 text-sm leading-[1.4] [font-weight:var(--font-weight-heavy)] text-text"
    >
      <UiIcon
        name="lock"
        size="sm"
        fill
        class="flex-none text-text-muted"
      />
      <span>This Winnie is full: {{ MAX_CHALLENGES_PER_WINNIE }} / {{ MAX_CHALLENGES_PER_WINNIE }} Challenges. Delete one to add
        another, or <UiLinkButton @click="$emit('create')">start a new Winnie</UiLinkButton>.</span>
    </p>
  </form>
</template>
