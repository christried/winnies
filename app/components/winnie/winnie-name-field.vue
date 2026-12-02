<script setup lang="ts">
import { MAX_WINNIE_NAME_LENGTH } from "~~/shared/constants";
import { softCounter } from "~/utils/winnie-name";

// The Winnie name field of Create Winnie (#398), also the welcome's (#399): any length goes in, the counter `n / 30`
// shows within 10 characters of the limit and turns Cherry past it (#172), and every refused submit shakes it. It only
// draws: the form's state is `createWinnieForm`'s, handed in by the caller. Other attributes (`autofocus`) reach the input.

const props = withDefaults(defineProps<{
  /** The message on the field, from the last refused submit. */
  error?: string;
  /** The form's count of refused submits: each one shakes the field, also when the message stays the same. */
  refusals?: number;
  /** While the request runs. */
  readonly?: boolean;
  /** The welcome's inline field has no label row: the label is the input's name. */
  hideLabel?: boolean;
  /** The modal's is "e.g. Kitty vs. the world". */
  placeholder?: string;
}>(), {
  error: undefined,
  refusals: 0,
  readonly: false,
  hideLabel: false,
  placeholder: "e.g. Kitty vs. the world",
});

const name = defineModel<string>({ required: true });

const field = useTemplateRef("field");

// The input shakes by itself when its message appears or changes. A refusal with the same message changes nothing it
// sees, so that one is shaken here. Both refs change in the same tick, so one watcher sees them together.
watch(() => [props.refusals, props.error] as const, ([refusals, error], [before, previousError]) => {
  if (refusals !== before && error && error === previousError)
    field.value?.shake();
});

// The counter shows only near the limit: the input's `counter` draws it whenever it is set.
const counter = computed(() => softCounter(name.value, MAX_WINNIE_NAME_LENGTH)
  ? MAX_WINNIE_NAME_LENGTH
  : undefined);
</script>

<template>
  <UiTextInput
    ref="field"
    v-model="name"
    label="Winnie name"
    :hide-label="hideLabel"
    :placeholder="placeholder"
    :counter="counter"
    :readonly="readonly"
    :error="error"
    autocomplete="off"
  />
</template>
