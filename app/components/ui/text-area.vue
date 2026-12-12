<!-- app/components/ui/text-area.vue -->
<script setup lang="ts">
import type { HTMLAttributes, StyleValue } from "vue";
import type { MaterialIconName } from "~/utils/material-icons";
import { counterState } from "~/utils/text-input";

// The multi-line text field (#581): the edit card's Note (frame 09a, WorkspaceP6 `data-ef="note"`). `UiTextInput`'s
// label row with its info popover, counter, error and R33 shake around a `<textarea>` in the handoff's well: two rows high and at least
// 78px, radius 24px, resizable in height only. Like `UiTextInput`, `class` and `style` land on the root and everything
// else (`aria-*`, `data-*`, `onKeydown`, ...) on the native field, so the only emit is `update:modelValue`.
defineOptions({ inheritAttrs: false });

const props = withDefaults(defineProps<{
  /** The visible label, which is also the field's accessible name. */
  label: string;
  /** A filled icon before the label: the Note's `sticky_note_2`. */
  icon?: MaterialIconName;
  /** The native placeholder. */
  placeholder?: string;
  /** Keeps focus and selection, and stops typing. */
  readonly?: boolean;
  /** The message under the field, in Cherry. A truthy `error` is the error state. */
  error?: string;
  /** What the field is for, in the info popover beside its label (#664), as `UiTextInput`'s `info`. */
  info?: string;
  /** The limit the counter counts against: shows `n / limit`, Cherry above it. The field itself takes any length. */
  counter?: number;
  /** The rows the field opens with. */
  rows?: number;
  /**
   * The Briefing's field (#766, frame 31b): at least 220px, radius 22, growing with its text up to 60% of the viewport
   * and then scrolling, 16px text; not resizable by hand.
   */
  tall?: boolean;
  /** The counter counts the text without the blanks and line breaks around it, as the field's trimming schema checks it */
  trimCount?: boolean;
}>(), {
  icon: undefined,
  placeholder: undefined,
  readonly: false,
  error: undefined,
  info: undefined,
  counter: undefined,
  rows: 2,
  tall: false,
  trimCount: false,
});

const model = defineModel<string | null | undefined>();

const { t } = useI18n();
const attrs = useAttrs();
const uid = useId();
const fieldId = `${uid}-field`;
const messageId = `${uid}-message`;
const counterId = `${uid}-counter`;

const m = useWinniesMotion();
const field = useTemplateRef<HTMLTextAreaElement>("field");

const count = computed(() => props.counter === undefined
  ? null
  : counterState(String(model.value ?? ""), props.counter, { trim: props.trimCount }));

const describedBy = computed(() => [
  props.error ? messageId : null,
  count.value ? counterId : null,
]
  .filter(Boolean)
  .join(" ") || undefined);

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
 * Everything else the caller put on the component, then what this component owns.
 * @returns the attributes and listeners of the native field
 */
function fieldBindings() {
  const rest = Object.fromEntries(Object.entries(attrs).filter(([key]) => key !== "class" && key !== "style"));
  return {
    ...rest,
    "id": fieldId,
    "aria-invalid": props.error
      ? ("true" as const)
      : undefined,
    "aria-describedby": describedBy.value,
  };
}

// R33: the error shakes once, when its message appears or changes; not on first render.
watch(() => props.error, (next, previous) => {
  if (next && next !== previous)
    m.shake(field.value);
});

defineExpose({
  /**
   * Puts the caret in the field.
   * @returns nothing
   */
  focus: () => field.value?.focus(),
  /**
   * Selects the whole text.
   * @returns nothing
   */
  select: () => field.value?.select(),
  /**
   * Shakes the well once more (R33), for a refusal whose message is the one already shown.
   * @returns nothing
   */
  shake: () => m.shake(field.value),
});
</script>

<template>
  <div class="min-w-0" v-bind="rootBindings()">
    <div class="mb-1.5 flex items-baseline justify-between gap-3 px-2">
      <span class="flex items-center gap-1.5 [&>button]:-my-1">
        <label :for="fieldId" class="flex items-center gap-1.25 text-sm leading-[1.4] [font-weight:var(--font-weight-heavy)]">
          <UiIcon
            v-if="icon"
            :name="icon"
            size="sm"
            fill
            class="self-center"
          />{{ label }}
        </label>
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

    <textarea
      ref="field"
      :value="model ?? ''"
      :rows="rows"
      :placeholder="placeholder"
      :readonly="readonly"
      class="box-border block w-full min-w-0 appearance-none border-0 bg-surface-sunken px-[18px] py-3.5 [font-weight:var(--font-weight-strong)] text-text caret-focus shadow-well outline-none placeholder:text-text-muted not-aria-invalid:not-focus-visible:hover:shadow-[var(--shadow-well),0_0_0_var(--border-thin)_var(--color-border)] focus-visible:shadow-[var(--shadow-well),0_0_0_var(--focus-offset)_var(--focus-halo)] focus-visible:outline-[length:var(--focus-width)] focus-visible:outline-offset-[var(--focus-offset)] focus-visible:[outline-color:var(--focus-ring)] focus-visible:outline-solid aria-invalid:shadow-[var(--shadow-well),0_0_0_var(--focus-width)_var(--color-danger)]"
      :class="tall
        ? '[field-sizing:content] max-h-[60dvh] min-h-[220px] resize-none rounded-[22px] text-base leading-[1.55] max-sm:text-[15.5px]'
        : 'min-h-[78px] resize-y rounded-[24px] text-[15px] leading-normal'"
      v-bind="fieldBindings()"
      @input="model = ($event.target as HTMLTextAreaElement).value"
    />

    <UiFieldMessage
      v-if="error"
      :id="messageId"
      variant="error"
    >
      {{ error }}
    </UiFieldMessage>
  </div>
</template>
