<!-- app/components/ui/counter.vue -->
<script setup lang="ts">
import type UiTextInput from "~/components/ui/text-input.vue";
import { MAX_COUNT } from "#shared/constants";
import { overshoot } from "#shared/utils/counter";
import { numberValue } from "~/utils/text-input";

// The handoff's counter (#319): `-`, a typeable count over a Target, `+`. It is controlled like `UiSwitch`: it asks, the
// parent decides, and the count it shows always ends as `value`. It never fetches and applies no rule (clamp, win,
// un-win): `shared/utils/counter.ts` is the caller's. The Challenge row's Counter (#417). A button at its bound (`-` at 0,
// `+` at 9999) stays enabled, asks nothing and shakes the well, as the prototype's `step` does.
//
// Past its Target (#621, frame 07a) the count is over the Target (132 / 120): the well turns Butter, so it never reads as
// "at target", and a gold sticker carries the Overshoot ("+12"). The field's description says it: "12 over target", and
// "At target" at the Target.
const props = defineProps<{
  /** The count. The parent holds it: it changes only when the parent takes what `step` or `set` asked for. */
  value: number;
  /** The Target, a whole number of 1 or more. */
  target: number;
  /** What is counted, e.g. the game. Only in the names: "Decrease Boss Rush", "Boss Rush count". */
  subject?: string;
  /** The whole counter is inert and dimmed once. */
  disabled?: boolean;
}>();

const emit = defineEmits<{
  /** `-` or `+` was pressed: asked for, not done. Never at that button's bound, and never while disabled. */
  step: [delta: 1 | -1];
  /** A typed count was saved (Enter or blur): the whole number as typed, not clamped, and only when it differs from `value`. Asked for, not done. */
  set: [count: number];
}>();

const m = useWinniesMotion();
const input = useTemplateRef<InstanceType<typeof UiTextInput>>("input");
const well = useTemplateRef<HTMLElement>("well");
const count = useTemplateRef<HTMLElement>("count");
const sticker = useTemplateRef<HTMLElement>("sticker");
const spokenId = useId();

// `value >= target`, as `isWonByCounter`: at its Target or over it.
const full = computed(() => props.target > 0 && props.value >= props.target);
// The Overshoot: how far the count is over the Target, 0 at it and below.
const over = computed(() => overshoot({ count: props.value, target: props.target }));

const { t } = useI18n();
const decreaseLabel = computed(() => props.subject
  ? t("ui.counter.decreaseFor", { subject: props.subject })
  : t("ui.counter.decrease"));
const increaseLabel = computed(() => props.subject
  ? t("ui.counter.increaseFor", { subject: props.subject })
  : t("ui.counter.increase"));
// The buttons' tooltips (#510). They say what "Decrease" and "Increase" already say, so they describe nothing.
const takeOne = computed(() => ({
  text: t("ui.counter.takeOne"),
  describes: false,
}));
const addOne = computed(() => ({
  text: t("ui.counter.addOne"),
  describes: false,
}));
const countLabel = computed(() => props.subject
  ? t("ui.counter.countFor", { subject: props.subject })
  : t("ui.counter.count"));
// What the count's field says after its name and its value: how far over the Target it is, or that it is at it.
const spoken = computed(() => {
  if (over.value > 0)
    return t("ui.counter.over", { count: over.value });
  return full.value
    ? t("ui.counter.atTarget")
    : "";
});

// What the field shows, and whether the user has typed since it last showed `value`. `dirty` is not shown, so it is not
// reactive: it decides whether a change of `value` may overwrite the draft and whether a blur has anything to save.
const draft = ref(String(props.value));
let dirty = false;

/**
 * Takes what the field emits as the draft. Typing is a new edit.
 * @param next the bare text input's text
 */
function onDraft(next: string | number | null | undefined) {
  draft.value = String(next ?? "");
  dirty = true;
}

/**
 * Saves the edit: asks for the whole number typed when it differs from `value`. An empty or unreadable draft asks for
 * nothing. Either way the field shows `value` afterwards, once the parent has had its tick to take the count: it may
 * take it, clamp it or refuse it.
 */
async function commit() {
  if (!dirty)
    return;
  dirty = false;
  const typed = numberValue(draft.value.trim());
  if (typed !== "" && Number.isFinite(typed)) {
    const whole = Math.trunc(typed);
    if (whole !== props.value)
      emit("set", whole);
  }
  await nextTick();
  draft.value = String(props.value);
}

/**
 * Enter saves and leaves the field. The blur it causes finds nothing left to save.
 * @param event the native input's `keydown`
 */
function onEnter(event: KeyboardEvent) {
  if (event.isComposing)
    return;
  void commit();
  (event.target as HTMLInputElement).blur();
}

/**
 * Esc gives the edit up: nothing is asked, nothing animates, and the field shows `value` again.
 * @param event the native input's `keydown`
 */
function onEsc(event: KeyboardEvent) {
  dirty = false;
  draft.value = String(props.value);
  (event.target as HTMLInputElement).blur();
}

/**
 * Focus selects the whole count, as the pill it replaces did, so a typed number replaces it.
 */
function selectAll() {
  input.value?.select();
}

/**
 * Asks for a step, or shakes the well when the step would go past a bound: `-` at 0, `+` at 9999.
 * @param delta the direction of the step
 */
function press(delta: 1 | -1) {
  const atBound = delta < 0
    ? props.value <= 0
    : props.value >= MAX_COUNT;
  if (atBound) {
    m.shake(well.value);
    return;
  }
  emit("step", delta);
}

// Not immediate: a first render draws its end state. R23 and R24 follow the prop, never the click, so a refused step plays
// nothing and a count the parent pushed (a realtime update) rolls too. Both recipes return null under reduced motion.
watch(() => props.value, (now, before) => {
  if (!dirty)
    draft.value = String(now);
  if (now === before)
    return;
  m.roll(count.value, Math.sign(now - before));
  // R24 belongs to the step that reaches the Target, never to one past it (#621).
  if (props.target > 0 && before < props.target && now >= props.target)
    m.full(well.value);
  // A step up that lands past the Target pops the sticker, harder when it first appears, as the prototype's `step` does.
  // The sticker is drawn only once the count is past the Target, so it is popped after the render.
  if (props.target > 0 && now > before && now > props.target) {
    const scale = before <= props.target
      ? 1.8
      : 1.35;
    void nextTick(() => m.pop(sticker.value, scale));
  }
});
</script>

<template>
  <!-- Dimmed once, here: the buttons and the count dim themselves when disabled (`!`, as their own single-class opacity is out-specified by a state variant). `role="group"` makes the widget one thing for a screen reader and lets `aria-disabled` stand (a role-less `div` may not carry it); that is what lets axe see that the dimmed `/ target`, which is no control, is part of a disabled widget. -->
  <div
    data-counter
    role="group"
    :aria-disabled="disabled || undefined"
    class="inline-flex items-center gap-2"
    :class="disabled && 'cursor-not-allowed opacity-45 [&_button]:opacity-100! [&_input]:opacity-100!'"
  >
    <UiIconButton
      size="sm"
      icon="remove"
      :label="decreaseLabel"
      :tooltip="takeOne"
      :disabled="disabled"
      :class="disabled && 'cursor-not-allowed'"
      @click="press(-1)"
    />
    <!-- The well clips the roll (R23), so the sticker sits beside it, on the frame the two share. -->
    <span class="relative inline-flex">
      <!-- The jelly (R24) is on the well, the roll on `data-count`: the engine never animates the input itself. Matcha at the Target, Butter past it (07a). -->
      <span
        ref="well"
        data-well
        class="inline-flex h-(--icon-btn-sm) min-w-24 items-center justify-center gap-[5px] overflow-hidden rounded-pill bg-surface-sunken px-3 [font-family:var(--font-display)] text-base leading-none [font-weight:var(--font-weight-display)] text-text shadow-well"
        :class="over > 0
          ? 'bg-complete! text-on-accent! shadow-[0_var(--lip-sm)_0_-1px_var(--color-complete-lip)]!'
          : full && 'bg-won! text-on-accent! shadow-[0_var(--lip-sm)_0_-1px_var(--color-won-lip)]!'"
      >
        <!-- The bare text input: the well's font and colour, as wide as its digits, the card's 2px outline on focus. -->
        <span
          ref="count"
          data-count
          class="inline-flex"
        >
          <UiTextInput
            ref="input"
            variant="bare"
            inputmode="numeric"
            hide-label
            :label="countLabel"
            :model-value="draft"
            :disabled="disabled"
            :aria-disabled="disabled ? 'true' : undefined"
            :described-by="spoken ? spokenId : undefined"
            @update:model-value="onDraft"
            @focus="selectAll"
            @keydown.enter.prevent="onEnter"
            @keydown.esc.prevent="onEsc"
            @blur="commit"
          />
        </span>
        <span
          data-target
          aria-hidden="true"
          :class="full ? 'text-on-accent opacity-75' : 'text-text-muted'"
        >/ {{ target }}</span>
        <!-- The field's description; the sticker is for the eye. -->
        <span
          v-if="spoken"
          :id="spokenId"
          data-spoken
          class="sr-only"
        >{{ spoken }}</span>
      </span>
      <!-- 07a's gold sticker of the Overshoot. The tilt is on the frame, so the sticker's pop ends on it. -->
      <span
        v-if="over > 0"
        data-over
        aria-hidden="true"
        class="pointer-events-none absolute -top-[15px] -right-3 rotate-8"
      >
        <span
          ref="sticker"
          class="flex h-6 items-center rounded-xl bg-highlight-gold px-2 [font-family:var(--font-display)] text-[13px] leading-none [font-weight:var(--font-weight-display)] whitespace-nowrap text-(--p-cocoa-900) [box-shadow:0_0_0_2px_var(--color-surface),0_3px_0_1px_var(--color-complete-lip)]"
        >+{{ over }}</span>
      </span>
    </span>
    <!-- Butter, as the card draws it: the inline style beats the button's `[--lip:…]`, and hover and press read `--lip`. -->
    <UiIconButton
      size="sm"
      icon="add"
      :label="increaseLabel"
      :tooltip="addOne"
      :disabled="disabled"
      :class="disabled && 'cursor-not-allowed'"
      style="background:var(--color-complete);--lip:var(--color-complete-lip);color:var(--color-on-accent)"
      @click="press(1)"
    />
  </div>
</template>
