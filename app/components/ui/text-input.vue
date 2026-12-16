<!-- app/components/ui/text-input.vue -->
<script setup lang="ts">
import type { HTMLAttributes, StyleValue } from "vue";
import { counterState, fitsDigits, numberValue, onlyDigits } from "~/utils/text-input";

// `class` and `style` land on the root, everything else (`aria-*`, `data-*`, `autofocus`, `min`, vee-validate's
// `nameAttrs`, `onBlur`, `onKeydown`, ...) on the native input. So the only emit is `update:modelValue`: a declared
// `blur` or `input` emit would be taken out of the attrs and never reach the input.
defineOptions({ inheritAttrs: false });

const props = withDefaults(defineProps<{
  /** Accessible name: the visible label, or the `aria-label` when `hideLabel` is set. */
  label: string;
  /** No visible label row: the label is the input's `aria-label`. */
  hideLabel?: boolean;
  /**
   * `number` is a 110px Mochiy well, `inline` is the 50px well inside rows and edit cards. `bare` has no well: a text
   * input inside another control's well (the Counter's count), in the font and colour around it, as wide as its text,
   * with a 2px outline on focus.
   */
  variant?: "default" | "number" | "inline" | "bare";
  /** The native placeholder, which is also what the e2e tests find the field by. */
  placeholder?: string;
  /** The native limit, which stops typing. A field with a `counter` has none. */
  maxlength?: number;
  /** Dims the well and stops focus and typing. No hover ring. */
  disabled?: boolean;
  /** Keeps focus, selection and the hover ring, and stops typing. */
  readonly?: boolean;
  /** The message under the input, in Cherry. A truthy `error` is the error state. */
  error?: string;
  /** Wins over `hint`, loses to `error`. */
  success?: string;
  /** The muted line under the input. Loses to `success` and `error`. */
  hint?: string;
  /**
   * What the field is for, in the info popover beside its label (spec #629): for an explanation that would otherwise be
   * the `hint`. Needs the visible label.
   */
  info?: string;
  /** The id of an element outside the field that describes it too, such as a Counter's "12 over target" (#621). */
  describedBy?: string;
  /** The limit the counter counts against: shows `n / limit`, Cherry above it. */
  counter?: number;
  /**
   * The number variant hugs its digits instead of its 110px: room for `min` digits, growing with a longer number up to
   * `max` digits, and one digit more for the caret. Its placeholder is set small, in the body font, to fit that room, and
   * is gone while the field has the focus. It takes digits only, at most `max` of them, as the Owner types (#662). The
   * root is as wide as the well unless the caller makes it wider; a message under it adds nothing to that width and may
   * run past it as far as the root's `--message-w`.
   */
  digits?: Digits;
}>(), {
  hideLabel: false,
  variant: "default",
  placeholder: undefined,
  maxlength: undefined,
  disabled: false,
  readonly: false,
  error: undefined,
  success: undefined,
  hint: undefined,
  info: undefined,
  counter: undefined,
  digits: undefined,
});

/** How many digits a hugging number well has room for. */
interface Digits {
  /** The digits it has room for when empty or short. */
  min: number;
  /** The digits it grows to at most. */
  max: number;
}

/** `undefined` and `null` show as empty. The number variant emits a number when the text parses and `""` when empty. */
const model = defineModel<string | number | null | undefined>();

const { t } = useI18n();
const attrs = useAttrs();
const uid = useId();
const inputId = `${uid}-input`;
const messageId = `${uid}-message`;
const counterId = `${uid}-counter`;

const m = useWinniesMotion();
const input = useTemplateRef<HTMLInputElement>("input");

const isNumber = computed(() => props.variant === "number");
const isBare = computed(() => props.variant === "bare");

// What the user typed, kept while it still stands for the model: a number input holding `1.0` has the model `1`, and
// writing "1" back would eat the zero the user is on the way to a `1.05` with.
const typed = ref<string>();
const shown = computed(() => {
  const value = model.value ?? "";
  if (typed.value !== undefined) {
    const same = isNumber.value
      ? numberValue(typed.value) === value
      : typed.value === value;
    if (same)
      return typed.value;
  }
  return String(value);
});

// The most digits a number well with `digits` takes, which then takes digits only (#662).
const digitLimit = computed(() => isNumber.value
  ? props.digits?.max
  : undefined);

/**
 * Refuses a non-digit before it lands in a number well with `digits` (#662): a number input takes a sign, a point and an
 * `e`, and reads a text it cannot parse as `""`.
 * @param event the native `beforeinput` event
 */
function onBeforeInput(event: InputEvent) {
  if (digitLimit.value !== undefined && event.data !== null && !onlyDigits(event.data))
    event.preventDefault();
}

/**
 * Takes the native input's text into the model. A number well with `digits` refuses a digit past its `max` and any text
 * the browser cannot parse (#662, `badInput`, which tells it from a cleared field): the input gets back what it held and
 * the model stays.
 * @param event the native `input` event, whose target is the input
 * @returns whether the text was taken
 */
function onInput(event: Event) {
  const field = event.target as HTMLInputElement;
  const text = field.value;
  if (digitLimit.value !== undefined && !fitsDigits(field.validity.badInput ? null : text, digitLimit.value)) {
    field.value = shown.value;
    return false;
  }
  typed.value = text;
  model.value = isNumber.value
    ? numberValue(text)
    : text;
  return true;
}

const message = computed(() => {
  if (props.error)
    return { variant: "error", text: props.error } as const;
  if (props.success)
    return { variant: "success", text: props.success } as const;
  if (props.hint)
    return { variant: "hint", text: props.hint } as const;
  return null;
});

const invalid = computed(() => Boolean(props.error));
const count = computed(() => props.counter === undefined
  ? null
  : counterState(String(model.value ?? ""), props.counter));

// Only the ids of what is rendered: an id with no element behind it describes nothing.
const describedBy = computed(() => [
  message.value ? messageId : null,
  count.value ? counterId : null,
  props.describedBy,
]
  .filter(Boolean)
  .join(" ") || undefined);

// `bare` hugs its text, the placeholder when empty; `ch` is a digit's width, so a count is exactly as wide as its digits.
const bareWidth = computed(() => isBare.value
  ? `${Math.max(shown.value.length || (props.placeholder?.length ?? 0), 1)}ch`
  : undefined);

// `digits`: `ch` is a digit's width in the well's own font; one more for the caret, plus 8px a side. The 8px is room, not
// padding: the well has none, so the small placeholder, wider than the digits' room, still fits and sits centred (an
// input draws text it cannot fit from its start). The width is the input's alone: a `ch` on the root would be the body
// font's, and the well would run past its root into the next control.
const digitsWidth = computed(() => {
  if (!isNumber.value || !props.digits)
    return undefined;
  const { min, max } = props.digits;
  return `calc(${Math.min(Math.max(shown.value.length, min), max) + 1}ch + 2 * var(--spacing) * 2)`;
});

/**
 * What the caller styled the component with.
 * @returns `class` and `style`, for the root
 */
function rootBindings() {
  return {
    class: attrs.class as HTMLAttributes["class"],
    style: attrs.style as StyleValue,
  };
}

/**
 * Everything the caller put on the component except `class` and `style`, then what this component owns: the caller
 * does not pass `id`, `aria-invalid` or `aria-describedby`, and if it does the input's own wins.
 * @returns the attributes and listeners of the native input
 */
function inputBindings() {
  const rest = Object.fromEntries(Object.entries(attrs).filter(([key]) => key !== "class" && key !== "style"));
  const callers = [rest.onInput].flat().filter((listener): listener is (event: Event) => void => typeof listener === "function");
  return {
    ...rest,
    // The model first, then the caller's own `onInput` (vee-validate's among them), which then reads the new value.
    "onInput": (event: Event) => {
      if (!onInput(event))
        return;
      for (const listener of callers)
        listener(event);
    },
    "onBeforeinput": onBeforeInput,
    "id": inputId,
    "aria-label": props.hideLabel
      ? props.label
      : undefined,
    "aria-invalid": invalid.value
      ? ("true" as const)
      : undefined,
    "aria-describedby": describedBy.value,
  };
}

// The input's classes, in the template. No `transition` and no `animation` on any state (R32): the rings appear at once.
// In Minimal (spec #653, the kit's `field`) the well is a 10px rounded rectangle with a 1px edge that reads at 3:1.
// The ring is a box-shadow on the well, like the reference; the transparent outline is what forced-colors mode draws.
// The Cherry ring wins on a focused field in error. Hover shows only on a field that is neither focused nor in error: a
// hover rule that stacked more variants than the focus one would out-specify it, and a field clicked into would show no
// focus ring.

// R33: the error shakes once, when its message appears or changes. Not on first render, so a page that loads in error
// stays still. The ring and the message are there at once and the shake runs on top; reduced motion makes no animation.
watch(() => props.error, (next, previous) => {
  if (next && next !== previous)
    m.shake(input.value);
});

defineExpose({
  /**
   * Puts the caret in the input.
   * @returns nothing
   */
  focus: () => input.value?.focus(),
  /**
   * Selects the whole text.
   * @returns nothing
   */
  select: () => input.value?.select(),
  /**
   * Shakes the well once more (R33), for a refusal whose message is the one already shown: a new message shakes by itself.
   * @returns nothing
   */
  shake: () => m.shake(input.value),
});
</script>

<template>
  <div
    class="min-w-0"
    :class="{ 'w-[110px]': isNumber && !digits, 'inline-block': isBare, 'relative': $slots.below }"
    v-bind="rootBindings()"
  >
    <div v-if="!hideLabel" class="mb-1.5 flex items-baseline justify-between gap-3 px-2">
      <span class="flex items-center gap-1.5 [&>button]:-my-1">
        <label :for="inputId" class="text-sm leading-[1.4] [font-weight:var(--font-weight-heavy)]">{{ label }}</label>
        <UiInfoPopover
          v-if="info"
          :label="t('common.aboutField', { name: label })"
          :text="info"
        />
      </span>
      <span
        v-if="count"
        :id="counterId"
        class="[font-family:var(--font-display)] text-xs leading-[1.45] [font-weight:var(--font-weight-display)]"
        :class="count.over ? 'text-danger-text' : 'text-text-muted'"
      >{{ count.text }}<span v-if="count.over" class="sr-only">{{ ` ${t("ui.textInput.overLimit")}` }}</span></span>
    </div>

    <input
      ref="input"
      :value="shown"
      :type="isNumber ? 'number' : 'text'"
      :placeholder="placeholder"
      :maxlength="maxlength"
      :disabled="disabled"
      :readonly="readonly"
      class="box-border block min-w-0 appearance-none border-0 caret-focus outline-none placeholder:text-text-muted disabled:opacity-50"
      :style="{ width: bareWidth ?? digitsWidth }"
      :class="{
        'cursor-not-allowed': disabled && attrs['aria-disabled'] === 'true',
        'w-full rounded-pill bg-surface-sunken text-text shadow-well focus-visible:shadow-[var(--shadow-well),0_0_0_var(--focus-offset)_var(--focus-halo)] focus-visible:outline-[length:var(--focus-width)] focus-visible:outline-offset-[var(--focus-offset)] focus-visible:[outline-color:var(--focus-ring)] focus-visible:outline-solid enabled:not-aria-invalid:not-focus-visible:hover:shadow-[var(--shadow-well),0_0_0_var(--border-thin)_var(--color-border)] aria-invalid:shadow-[var(--shadow-well),0_0_0_var(--focus-width)_var(--color-danger)] aria-invalid:focus-visible:shadow-[var(--shadow-well),0_0_0_var(--focus-width)_var(--color-danger)] minimal:rounded-[10px] minimal:shadow-[inset_0_0_0_1px_var(--color-control-lip)]': !isBare,
        'h-auto rounded-[6px] bg-transparent p-0 text-center focus-halo-outline': isBare,
        'h-(--input-h) px-(--input-pad-x) text-base leading-none [font-weight:var(--font-weight-strong)]': variant === 'default',
        'h-(--input-h) [appearance:textfield] text-center [font-family:var(--font-display)] text-base leading-none [font-weight:var(--font-weight-display)] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none': variant === 'number',
        'px-4': variant === 'number' && !digits,
        'px-0 placeholder:[font-family:var(--font-body)] placeholder:text-2xs placeholder:[font-weight:var(--font-weight-heavy)] focus:placeholder:text-transparent': variant === 'number' && digits,
        'h-(--btn-h) px-[18px] text-md leading-none [font-weight:var(--font-weight-strong)]': variant === 'inline',
      }"
      v-bind="inputBindings()"
    >
    <!-- What lies under the well, such as a combobox's list (#679): an absolute box without a top or a left sits
      at its place in the flow, right under the input, and the root it is placed in is as wide as the well. -->
    <slot name="below" />

    <!-- With `digits` the message adds nothing to the root's width: the outer box is none wide by itself and as wide as
      the root once laid out, and the message runs past it up to `--message-w`. -->
    <div
      v-if="message || (hideLabel && count)"
      :class="digits && 'w-0 min-w-full'"
    >
      <div
        class="flex items-start justify-between gap-3"
        :class="digits && 'w-max max-w-[var(--message-w,100%)] min-w-full'"
      >
        <UiFieldMessage
          v-if="message"
          :id="messageId"
          :variant="message.variant"
          class="min-w-0 flex-1"
        >
          {{ message.text }}
        </UiFieldMessage>
        <span
          v-if="hideLabel && count"
          :id="counterId"
          class="mt-1.5 ml-auto pr-2 [font-family:var(--font-display)] text-xs leading-[1.45] [font-weight:var(--font-weight-display)]"
          :class="count.over ? 'text-danger-text' : 'text-text-muted'"
        >{{ count.text }}<span v-if="count.over" class="sr-only">{{ ` ${t("ui.textInput.overLimit")}` }}</span></span>
      </div>
    </div>
  </div>
</template>
