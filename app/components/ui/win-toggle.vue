<!-- app/components/ui/win-toggle.vue -->
<script setup lang="ts">
import type { StyleValue } from "vue";
import type { TooltipTrigger } from "~/utils/tooltip";
import { mergeProps } from "vue";
import { controlName } from "~/utils/challenge-row";
import { CLAY_LIP, CLAY_LIVELY, clayCursor } from "~/utils/clay";
import { joinAnchorNames } from "~/utils/tooltip";
import { winToggleTooltip } from "~/utils/win-toggle";

// The tooltip (#510) wraps the button in a fragment, so the root no longer takes the caller's attributes by itself:
// `bound` joins them with the tooltip's binding, as `UiIconButton` does.
defineOptions({ inheritAttrs: false });

const props = withDefaults(defineProps<{
  /** Whether the Challenge is Won. The parent holds it: the toggle only emits. */
  won: boolean;
  /** A request is in flight: the spinner turns, presses are ignored, the toggle stays focusable. */
  busy?: boolean;
  /** Stops focus, click and Space. */
  disabled?: boolean;
  /** The game of the row it sits on, which ends its accessible name: "Mark Won, Hades" (#416). */
  subject?: string;
  /** Its Challenge has a Counter: a Won toggle's tooltip says the un-win sets the count one below its Target (#510). */
  counter?: boolean;
}>(), {
  busy: false,
  disabled: false,
  subject: undefined,
  counter: false,
});

const emit = defineEmits<{
  /** `next` (the opposite of `won`), asked for by a click or Space. Asked for, not done: `won` changes only if the parent takes it. */
  toggle: [next: boolean];
}>();

// The words are the component's own (`row.labels` in 06-copy.md). They are the accessible name: the disc has no text, and
// Won and Open differ by this word and by the icon (the check, the filled undo arrow), never by colour alone.
const LABEL_OPEN = "Mark Won";
const LABEL_WON = "Won · undo";
const label = computed(() => controlName(props.won
  ? LABEL_WON
  : LABEL_OPEN, props.subject));
const tooltip = computed(() => winToggleTooltip(props.won, props.counter));

const attrs = useAttrs();

/**
 * Everything the button gets: the tooltip's binding and the caller's attributes joined, the `anchor-name` lists by name.
 * @param trigger the tooltip's binding
 * @returns the attributes for the `<button>`
 */
function bound(trigger: TooltipTrigger) {
  return {
    ...mergeProps(trigger as unknown as Record<string, unknown>, attrs),
    style: joinAnchorNames(attrs.style as StyleValue | undefined, trigger.style["anchor-name"]),
  };
}

// The motion of a Won change belongs to the row and its list (C01: `playWon` in `utils/win-motion.ts`; R17, R18:
// `travelRows` in `utils/row-travel.ts`), because it moves the row's own elements and the row changes group. So the toggle starts nothing but its hover and
// press, which are CSS on the motion tokens, and the spinner (R35: the engine's `spin` loop, still under reduced motion).
const vLoop = useLoopDirective();

// The look is `button.vue`'s clay, as the handoff's `.w-win` draws it. `--lip` is the colour of the lip under the disc and
// the shadows below read it. A state's selector matches the real pseudo-class or the story's hook class (`is-hover`,
// `is-active`), so one definition serves both.
const STATE_CLASSES = {
  open: "bg-control text-text-muted [--lip:var(--color-control-lip)]",
  won: "bg-won text-on-accent [--lip:var(--color-won-lip)]",
} as const;

// The lip, the lift, the press and the cursors are `button.vue`'s clay (`utils/clay.ts`), matte as `.w-win` draws it, at
// the depth of `--lip-md`. An Open toggle hints at what a press does: the check takes the won-text colour over a won lip.
// A Won toggle only lifts (the reference's `[aria-checked=true]` rule follows its hover rule).
const HINT_CLASSES = {
  open: "hovering:[&:not(:is(:active,.is-active))]:text-won-text "
    + "hovering:[&:not(:is(:active,.is-active))]:[--lip:var(--color-won-lip)] ",
  won: "",
} as const;

// A busy toggle is not `disabled`, so it keeps its focus; it only swallows the press.
const inert = computed(() => props.busy || props.disabled);
const state = computed(() => props.won
  ? "won"
  : "open");
const cursor = computed(() => clayCursor(props.disabled, props.busy));
const lively = computed(() => inert.value
  ? ""
  : HINT_CLASSES[state.value] + CLAY_LIVELY.matte);

/**
 * A press. A busy or disabled toggle swallows it, and `preventDefault` stops a busy toggle inside a form from submitting
 * it; otherwise the parent hears of it.
 * @param event The click, which Space on a button also makes.
 */
function onClick(event: MouseEvent) {
  if (inert.value) {
    event.preventDefault();
    event.stopPropagation();
    return;
  }
  emit("toggle", !props.won);
}
</script>

<template>
  <UiTooltip
    v-slot="{ trigger }"
    :text="tooltip.text"
    :describes="tooltip.describes"
  >
    <button
      v-bind="bound(trigger)"
      type="button"
      role="switch"
      :aria-checked="won ? 'true' : 'false'"
      :aria-label="label"
      :aria-busy="busy ? 'true' : undefined"
      :disabled="disabled"
      class="relative inline-flex size-(--toggle-size) flex-none appearance-none items-center justify-center rounded-round border-0 p-0 [--btn-lip:var(--lip-md)] [transition:translate_var(--dur-hover)_var(--ease-hover),rotate_var(--dur-hover)_var(--ease-hover),box-shadow_var(--dur-fast)_var(--ease-spring),background_var(--dur-fast)_var(--ease-standard)] [&:is(:focus-visible,.is-focus)]:outline-[length:var(--focus-width)] [&:is(:focus-visible,.is-focus)]:outline-offset-[var(--focus-offset)] [&:is(:focus-visible,.is-focus)]:outline-focus [&:is(:focus-visible,.is-focus)]:outline-solid"
      :class="[
        STATE_CLASSES[state],
        disabled ? CLAY_LIP.disabled : CLAY_LIP.matte,
        lively,
        cursor,
      ]"
      @click="onClick"
    >
      <UiIcon
        v-if="busy"
        v-loop="'spin'"
        name="progress_activity"
        size="xl"
        :weight="700"
      />
      <!-- An Open toggle draws the check, a Won one the filled undo arrow: a press un-wins (#500, a deviation from the
         handoff's filled check). -->
      <UiIcon
        v-else
        :name="won ? 'undo' : 'check'"
        size="xl"
        :weight="700"
        :fill="won"
      />
    </button>
  </UiTooltip>
</template>
