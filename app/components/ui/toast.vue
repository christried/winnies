<!-- app/components/ui/toast.vue -->
<script setup lang="ts">
import type { MaterialIconName } from "~/utils/material-icons";
import type { ToastAction } from "~/utils/toast-action";
import type { ToastKind, ToastTimer } from "~/utils/toast-timer";
import { realTimerClock } from "~/utils/timer-clock";
import { actionTook } from "~/utils/toast-action";
import { createToastTimer, TOAST_TTL, toastClockKey } from "~/utils/toast-timer";

// The handoff's toast card (#315; 03-components.md, `toast`, and the prototype's card where the reference CSS differs). It is a
// plain card that animates nothing: `UiToastStack` plays R08 and R09, because only the stack knows when a toast arrives or
// leaves. It owns the one thing the stack cannot, the countdown, so hover and focus can pause it.
const props = defineProps<{
  /** The variant: the icon, the live-region role and how long it stays. */
  kind: ToastKind;
  /** Milliseconds before it asks to be dismissed. Left out, the time of its `kind` (`TOAST_TTL`); `null` stays until dismissed. Read once, at mount. */
  ttl?: number | null;
  /** One button beside the message (#392). Pressed once, it runs and then dismisses the toast or replaces its text. */
  action?: ToastAction;
}>();

const emit = defineEmits<{
  /** The dismiss button was pressed or the time ran out, at most once per toast. It only asks: the parent removes the toast. */
  dismiss: [];
}>();

// The kind reads by icon shape and colour, never by colour alone.
interface Disc {
  /** The glyph in the disc. */
  icon: MaterialIconName;
  /** The disc's colours. */
  classes: string;
}
const DISCS: Record<ToastKind, Disc> = {
  success: { icon: "check", classes: "bg-won text-on-accent" },
  info: { icon: "info", classes: "bg-ready text-on-accent" },
  error: { icon: "error", classes: "bg-danger-surface text-danger-text" },
};
const disc = computed(() => DISCS[props.kind]);

// The Cherry ring is a second shadow beside the popover's: one declaration, so it is an inline style. In Minimal (frame
// 26g) it is a 1px line, and the toast's corners are 14px.
const RING = "box-shadow: var(--shadow-popover), 0 0 0 var(--toast-ring, var(--border-ring)) var(--color-danger)";

// The countdown's time and timers: the browser's, unless a component test provides its own to move by hand (#453).
const clock = inject(toastClockKey, realTimerClock);

const root = useTemplateRef<HTMLElement>("root");

let timer: ToastTimer | undefined;
let dismissed = false;
let hovered = false;
let focused = false;

/** Asks the parent to remove the toast: from the button or from the countdown, once. */
function dismiss() {
  if (dismissed)
    return;
  dismissed = true;
  timer?.stop();
  emit("dismiss");
}

let acted = false;
/** The text that took the message's place, once an action with `replaceWith` ran. */
const replacement = ref<string>();
const showAction = computed(() => props.action !== undefined && replacement.value === undefined);

/**
 * Runs the caller's action, once. Then it asks to be dismissed, or shows the replacement text and drops the button. An
 * action that replaces the text says first whether it took: one that answers `false` or fails leaves the toast as it was,
 * so the replacement never claims what did not happen (a refused copy is not "Copied."), and the button takes another try.
 */
async function act() {
  const action = props.action;
  if (acted || !action)
    return;
  acted = true;
  if (action.replaceWith === undefined) {
    action.run();
    dismiss();
    return;
  }
  if (!await actionTook(action)) {
    acted = false;
    return;
  }
  replacement.value = action.replaceWith;
  // The pressed button leaves the DOM and the focus with it: Dismiss takes it, so it stays in the toast that still holds
  // the countdown, and leaving the toast lets the countdown go as before.
  await nextTick();
  root.value?.querySelector<HTMLElement>("[data-toast-dismiss]")?.focus();
}

// The timer is time, not motion: it runs under reduced motion too. Browser only, so the server renders no timer.
onMounted(() => {
  const ms = props.ttl === undefined
    ? TOAST_TTL[props.kind]
    : props.ttl;
  if (ms !== null)
    timer = createToastTimer(ms, dismiss, clock);
});
onBeforeUnmount(() => timer?.stop());

/** Holds the countdown while the pointer or the focus is on the toast, and lets it run when neither is. */
function syncTimer() {
  if (hovered || focused)
    timer?.pause();
  else
    timer?.resume();
}

/**
 * Notes where the pointer is.
 * @param over true when it entered the toast, false when it left
 */
function onPointer(over: boolean) {
  hovered = over;
  syncTimer();
}

/** Notes that the focus is on the toast. */
function onFocusIn() {
  focused = true;
  syncTimer();
}

/**
 * Notes that the focus left the toast, unless it only moved to another of the toast's own controls: then it stays held.
 * @param event the focusout event
 */
function onFocusOut(event: FocusEvent) {
  if (event.relatedTarget instanceof Node && root.value?.contains(event.relatedTarget))
    return;
  focused = false;
  syncTimer();
}
</script>

<template>
  <div
    ref="root"
    :role="kind === 'error' ? 'alert' : 'status'"
    :data-kind="kind"
    class="grid w-full items-center gap-3 rounded-xl bg-surface-raised py-2.5 ps-3 pe-2 text-sm leading-[1.4] font-strong text-text minimal:rounded-[14px] minimal:[--toast-ring:1px]"
    :class="[
      showAction ? 'grid-cols-[auto_minmax(0,1fr)_auto_auto]' : 'grid-cols-[auto_minmax(0,1fr)_auto]',
      kind !== 'error' && 'shadow-popover',
    ]"
    :style="kind === 'error' ? RING : undefined"
    @pointerenter="onPointer(true)"
    @pointerleave="onPointer(false)"
    @focusin="onFocusIn"
    @focusout="onFocusOut"
  >
    <span
      class="flex size-9 items-center justify-center rounded-round"
      :class="disc.classes"
    >
      <UiIcon
        :name="disc.icon"
        size="md"
        fill
        :weight="600"
      />
    </span>
    <div class="min-w-0 [text-wrap:pretty] [overflow-wrap:anywhere]">
      <template v-if="replacement === undefined">
        <slot />
      </template>
      <template v-else>
        {{ replacement }}
      </template>
    </div>
    <UiButton
      v-if="action && replacement === undefined"
      size="sm"
      @click="act"
    >
      {{ action.label }}
    </UiButton>
    <UiIconButton
      icon="close"
      :label="$t('common.dismiss')"
      data-toast-dismiss
      variant="ghost"
      size="sm"
      @click="dismiss"
    />
  </div>
</template>
