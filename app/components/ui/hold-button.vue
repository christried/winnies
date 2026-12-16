<!-- app/components/ui/hold-button.vue -->
<script setup lang="ts">
import type { MaterialIconName } from "~/utils/material-icons";
import { createHold, HOLD_HINT, HOLD_MS, holdClockKey } from "~/utils/hold-to-confirm";
import { realTimerClock } from "~/utils/timer-clock";
import { triggerAttrs } from "~/utils/tooltip";

// The kit's button in its hold form (#507): instead of a click it reports `confirm` once it has been held for one second
// (`HOLD_MS`), by a pointer or by Space or Enter. It fills from one side to the other while held; letting go early,
// moving off, losing focus or `cancel()` (the dialog closing) empties the fill. A press too short shows "Hold to
// confirm" in the tooltip's bubble for a moment. When a hold starts, confirms and ends is `utils/hold-to-confirm.ts`;
// this component turns events into its calls and draws what it reports. The look, the busy spinner and the lip are
// `UiButton`'s. The tooltip wraps the button in a fragment, so the caller's attributes are bound by hand, as in
// `UiIconButton`.
//
// On a phone (below 640px; D44, F1, phone-part1.md `hold button`; #672) a line under the button always says "Hold for a
// second to confirm", with the touch icon: there it is information, not a bubble after a press too short, which stays
// as well. The accessible name already says "hold to confirm", so the line is not read twice. From 640px up the button
// stands alone, as before: the wrapper is `display: contents` there.
defineOptions({ inheritAttrs: false });

const props = withDefaults(defineProps<{
  /** The visible words, e.g. "Delete Winnie". The accessible name adds ", hold to confirm". */
  label: string;
  /** The colour, as `UiButton`'s. */
  variant?: "primary" | "secondary" | "won" | "pinned" | "danger" | "heavy";
  /** Height, as `UiButton`'s. */
  size?: "sm" | "md" | "lg";
  /** A leading icon. While `busy` the spinner takes its place. */
  icon?: MaterialIconName;
  /** The action is running: the spinner turns, no hold starts, the button stays focusable. */
  busy?: boolean;
  /** The word shown while `busy`, e.g. "Deleting…". */
  busyLabel?: string;
  /** No hold starts and the button takes no focus. */
  disabled?: boolean;
  /**
   * Asked when a press could start a hold; false starts none, with no fill and no hint. The Copy dialog checks its name
   * here and shows the field's error (#509).
   */
  mayStart?: () => boolean;
}>(), {
  variant: "primary",
  size: "md",
  icon: undefined,
  busy: false,
  busyLabel: undefined,
  disabled: false,
  mayStart: undefined,
});

const emit = defineEmits<{
  /** The button was held for the whole hold. Never while `busy` or `disabled`. */
  confirm: [];
}>();

const attrs = useAttrs();
const m = useWinniesMotion();
const clock = inject(holdClockKey, realTimerClock);
/** What the template's `UiButton` is reached by: its one root, the `<button>`. */
interface ButtonRef {
  /** The `<button>` element. */
  $el: HTMLElement;
}
/** What `UiTooltip` exposes for a caller that shows its bubble itself. */
interface TooltipRef {
  /** Shows the bubble at `trigger`. */
  show: (trigger: HTMLElement) => void;
  /** Hides it. */
  hide: () => void;
}
const button = useTemplateRef<ButtonRef>("button");
const fill = useTemplateRef<HTMLElement>("fill");
const tip = useTemplateRef<TooltipRef>("tip");

const { t } = useI18n();
const inert = computed(() => props.busy || props.disabled);
// While busy the name is the busy word, as on any busy button.
const name = computed(() => props.busy
  ? undefined
  : t("ui.hold.label", { label: props.label }));

const hold = createHold({
  started: () => m.holdFill(fill.value, HOLD_MS),
  confirmed: () => {
    m.holdEmpty(fill.value, 1);
    m.release(button.value?.$el);
    emit("confirm");
  },
  cancelled: progress => m.holdEmpty(fill.value, progress),
  hint: (shown) => {
    const el = button.value?.$el;
    if (shown && el)
      tip.value?.show(el);
    else
      tip.value?.hide();
  },
}, clock);

/**
 * A pointer goes down: the main button of a mouse, a pen, a finger. A finger's pointer is captured by the button until it
 * lifts, so leaving would never be heard; the capture is released, and moving off cancels as with a mouse.
 * @param event the pointer's press
 */
function onPointerdown(event: PointerEvent) {
  if (event.button !== 0)
    return;
  const el = event.currentTarget as HTMLElement;
  if (el.hasPointerCapture?.(event.pointerId))
    el.releasePointerCapture(event.pointerId);
  hold.press("pointer", { inert: inert.value, mayStart: props.mayStart });
}

/**
 * Space or Enter down. Their own click (Enter's on keydown) never runs: only the hold confirms.
 * @param event the key press
 */
function onKeydown(event: KeyboardEvent) {
  if (event.key !== " " && event.key !== "Enter")
    return;
  event.preventDefault();
  hold.press("key", { repeat: event.repeat, inert: inert.value, mayStart: props.mayStart });
}

/**
 * Space or Enter up: Space's own click, which comes on keyup, never runs.
 * @param event the key's release
 */
function onKeyup(event: KeyboardEvent) {
  if (event.key !== " " && event.key !== "Enter")
    return;
  event.preventDefault();
  hold.release("key");
}

// A button that goes busy or disabled mid-hold lets go.
watch(inert, (now) => {
  if (now)
    hold.cancel();
});

onBeforeUnmount(() => hold.stop());

defineExpose({
  /** Ends a running hold without confirming: the dialog that holds the button is closing. */
  cancel() {
    hold.cancel();
  },
});
</script>

<template>
  <span class="contents max-sm:flex max-sm:min-w-0 max-sm:flex-col max-sm:items-stretch max-sm:gap-1.5">
    <UiTooltip
      ref="tip"
      v-slot="{ trigger }"
      :text="t(HOLD_HINT)"
      :describes="false"
      in-broadcast
    >
      <!-- `isolate` makes the button its own stacking context, so the fill (z -1) paints over its colour and under the
         icon and the words. No selection, callout, menu or panning while a finger holds it. A finger's press makes no
         mouse events and no click (`touchstart` prevented): when it lifts, what is under it may be another control
         already (the Copy dialog's next step, or the card moved by a name's error, #509), and the click would land there. -->
      <UiButton
        v-bind="triggerAttrs({ style: trigger.style }, attrs)"
        ref="button"
        class="isolate touch-none select-none [-webkit-touch-callout:none]"
        :variant="variant"
        :size="size"
        :icon="icon"
        :busy="busy"
        :busy-label="busyLabel"
        :disabled="disabled"
        :aria-label="name"
        data-hold
        @pointerdown="onPointerdown"
        @pointerup="hold.release('pointer')"
        @pointerleave="hold.cancel()"
        @pointercancel="hold.cancel()"
        @keydown="onKeydown"
        @keyup="onKeyup"
        @blur="hold.cancel()"
        @contextmenu.prevent
        @touchstart.prevent
      >
        <span
          aria-hidden="true"
          class="pointer-events-none absolute inset-0 -z-10 overflow-hidden rounded-[inherit]"
        >
          <span
            ref="fill"
            data-hold-fill
            class="block size-full origin-left [transform:scaleX(0)] bg-[color-mix(in_oklab,currentColor_22%,transparent)]"
          />
        </span>
        {{ label }}
      </UiButton>
    </UiTooltip>
    <span
      data-hold-line
      aria-hidden="true"
      class="hidden items-center justify-center gap-1.5 font-body text-[13px] leading-normal font-semibold [text-wrap:pretty] text-text-muted max-sm:flex"
    >
      <UiIcon name="touch_app" size="sm" />{{ t("ui.hold.line") }}
    </span>
  </span>
</template>
