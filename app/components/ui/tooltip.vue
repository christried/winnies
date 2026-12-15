<!-- app/components/ui/tooltip.vue -->
<script setup lang="ts">
import type { CSSProperties } from "vue";
import type { TooltipTrigger } from "~/utils/tooltip";
import { anchorPositioningSupported, fallbackPlacement } from "~/utils/anchored-popover";
import { bodyDialect } from "~/utils/motion/surface";
import { LONG_PRESS_MS, LONG_PRESS_SLOP, TOOLTIP_DELAY_MS, TOOLTIP_GAP, TOOLTIPS_OFF } from "~/utils/tooltip";

// The handoff's tooltip (#311, 03-components.md `tooltip`, R10): a cocoa bubble over its trigger that a resting mouse or
// the keyboard's focus brings up. It has no wrapper: the default slot hands the caller a `trigger` to `v-bind` onto the
// one element, so a screen's layout classes never meet a new box. The bubble is a sibling of the trigger, never teleported
// (a teleported one would sit in the `inert` page behind a modal).
const props = withDefaults(defineProps<{
  /** What the bubble says; for an icon button, its label. The `bubble` slot, where given, draws it instead. */
  text: string;
  /**
   * Whether the bubble describes the trigger. Leave it on where the bubble says something the trigger's name does not. An
   * icon button's bubble repeats its `aria-label`, so it passes `false`: the trigger gets no `aria-describedby` (a screen
   * reader would read the name twice) and the bubble is `aria-hidden`.
   */
  describes?: boolean;
  /**
   * Whether the tooltip exists. Off, the bubble is not in the page at all (its text would sit in the DOM, hidden, and a
   * query by that text would find it twice) and nothing the caller binds from the slot's `trigger` shows one. For a
   * caller that decides "only when cut" (#326, decision 9): it binds the trigger only then, and passes the same here.
   */
  enabled?: boolean;
  /**
   * Shows under the Broadcast Dialect too, which has no tooltip because the Overlay has no pointer. For a control a Viewer
   * points at on the Shared View, which speaks Broadcast: its header's Play this myself! on a phone (#498).
   */
  inBroadcast?: boolean;
  /**
   * A press toggles the bubble too, for a trigger that exists to show it: the info popover's icon (spec #629), which a
   * touch screen, having no hover, opens by a tap. A mouse's press leaves a shown bubble up, a tap or Enter closes it, and
   * a press anywhere outside the trigger closes it.
   */
  pressToggles?: boolean;
  /**
   * A finger's long press shows the bubble too, for a trigger that a phone has no other way to read: a cut text (#823).
   * The bubble stays up once the finger lifts, until the next press anywhere, and the click the lift may bring does
   * nothing, so a long press on a cut text inside a control never presses the control. While a finger rests on it the
   * trigger carries `data-pressing`, for a caller that keeps the phone's own long press (selection, callout) off it.
   */
  longPress?: boolean;
  /**
   * The bubble's id, for a caller whose other control the bubble describes too: the Look's choice on a Showcase page,
   * beside its info popover (#796). A fresh one otherwise.
   */
  bubbleId?: string;
}>(), {
  describes: true,
  enabled: true,
  inBroadcast: false,
  pressToggles: false,
  longPress: false,
});

defineSlots<{
  /** The trigger: the caller binds `trigger` onto its one element */
  default: (props: {
    /** The handlers and attributes that make the element the tooltip's trigger */
    trigger: TooltipTrigger;
  }) => unknown;
  /** What the bubble shows, for a bubble of more than one line (a cut game and "Click to edit", #665); `text` otherwise */
  bubble?: (props: {
    /** Whether a resting mouse brought the bubble up, not the keyboard's focus or a finger's long press */
    hovered: boolean;
  }) => unknown;
}>();

/** Where the popover goes when CSS does not place it: `position: fixed` offsets from the viewport's top left. */
interface Corner {
  /** Pixels from the viewport's left edge. */
  left: number;
  /** Pixels from the viewport's top edge. */
  top: number;
}

/** Where a finger went down, in the viewport. */
interface Point {
  /** Pixels from the viewport's left edge. */
  x: number;
  /** Pixels from the viewport's top edge. */
  y: number;
}

const m = useWinniesMotion();
const ownId = useId();
const id = props.bubbleId ?? ownId;
// An ancestor that switches its tooltips off for a while (a list while a row is dragged, #495): no bubble shows then,
// and the description stays.
const off = inject(TOOLTIPS_OFF, null);
const anchorName = `--tip-${id}`;

const popover = useTemplateRef<HTMLElement>("popover");
const bubble = useTemplateRef<HTMLElement>("bubble");

// `anchored` where CSS places the bubble, `fixed` where `fallbackPlacement` does. Read when the bubble shows, so a component test can
// stub the support check before the component mounts and a browser's answer is never frozen at import.
const placement = ref<"anchored" | "fixed">();
const fixed = ref<Corner>();

let timer: ReturnType<typeof setTimeout> | undefined;
let animation: Animation | null = null;
// The element the bubble is for, taken from the event that started it: a caller may bind its own `aria-describedby` over
// the tooltip's, so the trigger is never looked up through the DOM.
let triggerEl: HTMLElement | null = null;
// With `pressToggles`: the kind of pointer of the press under way, read by the click that ends it. With `longPress`: a
// finger's press under way until its click, whose focus (a phone's mousedown comes after the lift) is the press's.
let pressPointer: string | undefined;
// With `longPress`: the wait of a finger resting on the trigger, where and when it went down, and the trigger it rests on.
let holdTimer: ReturnType<typeof setTimeout> | undefined;
let holdFrom: Point | undefined;
let holdSince = 0;
let pressed: HTMLElement | null = null;
// Whether a resting mouse brought the shown bubble up: the `bubble` slot may say more to a mouse than to the keyboard or
// a finger ("Click to edit" is for a mouse, #665).
const hovered = ref(false);

const isOpen = () => !!popover.value?.matches(":popover-open");

/** Measures the bubble and puts the popover beside the trigger, for a browser that cannot do it with anchors. */
function place() {
  const trigger = triggerEl;
  const el = popover.value;
  if (!trigger || !el)
    return;
  // P is B's size and carries no scale: R10's pop-in on the first frame must not shrink the measure, and `offsetWidth`
  // would round a bubble of 114.4px to 114 and let it sit 0.4px past the margin.
  const { width, height } = el.getBoundingClientRect();
  // Above and centred; below only where it fits there and not above, where the bubble at least leaves the trigger uncovered.
  const { left, top } = fallbackPlacement(
    trigger.getBoundingClientRect(),
    { width, height },
    { width: document.documentElement.clientWidth, height: document.documentElement.clientHeight },
    { side: "above", align: "center", gap: TOOLTIP_GAP },
  );
  fixed.value = { left, top };
}

/**
 * Shows the bubble and plays R10. Nothing under Broadcast, unless `inBroadcast`: the Overlay has no tooltip.
 * @param trigger the element the event came to
 * @param byFocus whether the keyboard's focus brings it up
 */
function show(trigger: HTMLElement, byFocus = false) {
  bringUp(trigger, byFocus ? "focus" : "hover");
}

/**
 * Shows the bubble and plays R10, for what brought it up.
 * @param trigger the element the event came to
 * @param by a resting mouse, the keyboard's focus or a finger's long press
 */
function bringUp(trigger: HTMLElement, by: "hover" | "focus" | "press") {
  const el = popover.value;
  if (!el || !bubble.value || isOpen() || off?.value || (bodyDialect() === "broadcast" && !props.inBroadcast))
    return;
  triggerEl = trigger;
  hovered.value = by === "hover";
  placement.value = anchorPositioningSupported()
    ? "anchored"
    : "fixed";
  el.showPopover();
  if (placement.value === "fixed")
    place();
  // Only while shown, and not one listener per button: the Workspace has about 150.
  document.addEventListener("keydown", onKeydown, true);
  if (props.pressToggles)
    document.addEventListener("pointerdown", onOutsidePress, true);
  window.addEventListener("scroll", hide, true);
  window.addEventListener("resize", hide);
  // `tipIn` returns null under reduced motion, and the component then starts nothing of its own.
  animation = m.tipIn(bubble.value);
}

/** Hides the bubble and everything that waits for it. Safe to call when it is hidden. */
function hide() {
  clearTimeout(timer);
  timer = undefined;
  endHold();
  lift();
  triggerEl = null;
  pressPointer = undefined;
  animation?.cancel();
  animation = null;
  document.removeEventListener("keydown", onKeydown, true);
  document.removeEventListener("pointerdown", onOutsidePress, true);
  document.removeEventListener("pointerdown", hide, true);
  window.removeEventListener("click", swallowClick, true);
  window.removeEventListener("scroll", hide, true);
  window.removeEventListener("resize", hide);
  if (isOpen())
    popover.value?.hidePopover();
}

/** A popup whose item or option a bubble can stand over, and which closes on Esc itself: a menu, a listbox. */
const POPUP = "[role=menu], [role=listbox]";

/**
 * Esc takes the tooltip first. The capture listener on `document` runs before a modal's window listener, which skips a
 * prevented key, so the first Esc closes the bubble only and the second closes the modal. The trigger keeps its focus,
 * and the bubble stays hidden: only a new focus or a new pointer entry starts one. A bubble over a menu's item or a
 * listbox's option (a cut text, #823) hides and lets the Esc on: the popup closes at once, which a keyboard user expects
 * of it, and its focus goes back where it came from.
 * @param event the key press
 */
function onKeydown(event: KeyboardEvent) {
  // A key's click is its own, never the lift of a long press.
  window.removeEventListener("click", swallowClick, true);
  if (event.key !== "Escape")
    return;
  const inPopup = !!triggerEl?.closest(POPUP);
  hide();
  if (inPopup)
    return;
  event.preventDefault();
  event.stopPropagation();
}

/**
 * Touch never hovers, so only a mouse or a pen starts the pause. A press hides the bubble and nothing restarts the timer
 * until the pointer has left and entered again: a menu or a modal is opening, and the bubble would sit on it.
 * @param event the pointer's entry
 */
function onPointerenter(event: PointerEvent) {
  if (event.pointerType !== "mouse" && event.pointerType !== "pen")
    return;
  clearTimeout(timer);
  // Read now: `currentTarget` is null by the time the timer runs.
  const trigger = event.currentTarget as HTMLElement;
  timer = setTimeout(show, TOOLTIP_DELAY_MS, trigger);
}

/**
 * The pointer left the trigger. A finger "leaves" as it lifts, before its click: with `pressToggles` only a mouse or a
 * pen leaving hides the bubble, so a tap's own click decides.
 * @param event the pointer's exit
 */
function onPointerleave(event: PointerEvent) {
  if ((props.pressToggles || props.longPress) && event.pointerType !== "mouse" && event.pointerType !== "pen")
    return;
  hide();
}

/**
 * A press hides the bubble: a menu or a modal is opening. With `pressToggles` the click that follows decides instead.
 * @param event the press
 */
function onPointerdown(event: PointerEvent) {
  if (props.pressToggles) {
    pressPointer = event.pointerType;
    return;
  }
  hide();
  if (props.longPress && event.pointerType === "touch") {
    pressPointer = event.pointerType;
    holdFrom = { x: event.clientX, y: event.clientY };
    holdSince = performance.now();
    pressed = event.currentTarget as HTMLElement;
    pressed.setAttribute("data-pressing", "");
    holdTimer = setTimeout(showHeld, LONG_PRESS_MS, pressed);
  }
}

/** With `longPress`: stops waiting for a long press. */
function endHold() {
  clearTimeout(holdTimer);
  holdTimer = undefined;
  holdFrom = undefined;
}

/** With `longPress`: the finger is off the trigger, or the browser has its touch. */
function lift() {
  pressed?.removeAttribute("data-pressing");
  pressed = null;
}

/**
 * With `longPress`: a touch that ends in no click, a scroll. Nothing waits for the click, so the next keyboard focus is
 * the keyboard's again.
 */
function dropPress() {
  endHold();
  lift();
  pressPointer = undefined;
}

/**
 * With `longPress`: the finger has rested long enough. The bubble shows and stays up after the lift; the next press
 * anywhere hides it, and the click the lift may bring is swallowed before anything hears it (a menu chooses in the
 * click's capture phase).
 * @param trigger the element the finger rests on
 */
function showHeld(trigger: HTMLElement) {
  endHold();
  bringUp(trigger, "press");
  if (!isOpen())
    return;
  document.addEventListener("pointerdown", hide, true);
  window.addEventListener("click", swallowClick, true);
}

/**
 * The click a long press's lift brings, once: it presses nothing.
 * @param event the click, caught on its way down
 */
function swallowClick(event: MouseEvent) {
  window.removeEventListener("click", swallowClick, true);
  pressPointer = undefined;
  event.preventDefault();
  event.stopPropagation();
}

/**
 * With `longPress`: a finger that moves further than a long press allows is a scroll.
 * @param event the move
 */
function onPointermove(event: PointerEvent) {
  if (holdFrom && Math.hypot(event.clientX - holdFrom.x, event.clientY - holdFrom.y) > LONG_PRESS_SLOP)
    dropPress();
}

/** With `longPress`: the finger lifted, before the long press or after it. */
function onPointerup() {
  endHold();
  lift();
}

/**
 * With `longPress`: the browser took the touch. A finger that has rested at least half a long press without moving
 * further than a long press allows is the platform's own long press (iOS starts its selection or callout and cancels the
 * touch, with no context menu): the bubble shows at once, as on `contextmenu`. Sooner, it is a scroll, which starts with
 * the finger's first move: the long press ends, and no click follows.
 * @param event the cancel
 */
function onPointercancel(event: PointerEvent) {
  if (holdTimer !== undefined && performance.now() - holdSince >= LONG_PRESS_MS / 2) {
    lift();
    showHeld(event.currentTarget as HTMLElement);
    return;
  }
  dropPress();
}

/** With `longPress`: the click that ends a press, whose focus came before it. */
function endPress() {
  pressPointer = undefined;
}

/**
 * With `longPress`: the browser's own long press (a phone's context menu or text selection), which may come before the
 * bubble's and then takes the touch from the page: the bubble shows at once. Its own menu or selection is left to it.
 * @param event the context menu's event
 */
function onContextmenu(event: MouseEvent) {
  if (holdTimer !== undefined)
    showHeld(event.currentTarget as HTMLElement);
}

/**
 * With `pressToggles`: a mouse's or a pen's click shows the bubble and leaves it up, the pointer still resting on the
 * trigger; a tap, or Enter and Space on the keyboard, toggles it.
 * @param event the press that ended on the trigger, or Enter or Space
 */
function onClick(event: MouseEvent) {
  const hovering = pressPointer === "mouse" || pressPointer === "pen";
  pressPointer = undefined;
  if (isOpen()) {
    if (!hovering)
      hide();
    return;
  }
  clearTimeout(timer);
  show(event.currentTarget as HTMLElement);
}

/**
 * With `pressToggles`: a press anywhere but on the trigger closes the bubble. The bubble takes no pointer, so a tap on it
 * is a tap on what lies under it.
 * @param event the press, caught on its way down
 */
function onOutsidePress(event: PointerEvent) {
  if (triggerEl && !triggerEl.contains(event.target as Node))
    hide();
}

/**
 * A mouse click's focus is not `:focus-visible`, so a click never shows the bubble; the keyboard's focus does, at once.
 * @param event the focus event, whose `currentTarget` is the trigger
 */
function onFocus(event: FocusEvent) {
  focusShows(event.currentTarget as HTMLElement | null);
}

/**
 * The focus came to the trigger, or to the control that holds it (a cut text in a button, #823): the keyboard's shows
 * the bubble.
 * @param focused the element that has the focus
 * @param anchor what the bubble stands over, where it is not the focused element: the cut line inside the control
 */
function focusShows(focused: HTMLElement | null, anchor: HTMLElement | null = focused) {
  // With `pressToggles`, the focus a press brings leaves it to the press's click; with `longPress`, to the press.
  if ((props.pressToggles || props.longPress) && pressPointer !== undefined)
    return;
  if (anchor && focused?.matches(":focus-visible"))
    show(anchor, true);
}

const triggerBinding = computed((): TooltipTrigger => ({
  "aria-describedby": props.describes
    ? id
    : undefined,
  "style": { "anchor-name": anchorName },
  "onPointerenter": onPointerenter,
  "onPointerleave": onPointerleave,
  "onPointerdown": onPointerdown,
  "onFocus": onFocus,
  "onBlur": hide,
  ...props.pressToggles
    ? { onClick }
    : {},
  ...props.longPress
    ? {
        onPointermove,
        onPointerup,
        onPointercancel,
        onContextmenu,
        onClick: endPress,
      }
    : {},
}));

// A label that changes while the bubble is up (Start timer, Pause timer) changes its size: the fixed path measures again.
watch(() => props.text, async () => {
  await nextTick();
  if (isOpen() && placement.value === "fixed")
    place();
});

// A tooltip that stops existing, or is switched off, while its bubble is up takes its listeners with it.
watch(() => props.enabled && !off?.value, (on) => {
  if (!on)
    hide();
});

onBeforeUnmount(hide);

// For a caller that shows the bubble itself, not on hover or on its trigger's focus: the hold button's "Hold to confirm"
// after a press too short (#507), and a cut text inside a control, on the control's focus (#823). Nothing else calls them.
defineExpose({ show, hide, focusShows });

/**
 * The popover's own style. P is B's exact size (no padding, B is its only child): `position-area` places it above the
 * trigger, `flip-block` moves it below where there is no room, and the margin is the 10px gap, which flips with it.
 */
const style = computed((): CSSProperties => fixed.value && placement.value === "fixed"
  ? {
      position: "fixed",
      left: `${fixed.value.left}px`,
      top: `${fixed.value.top}px`,
      zIndex: "var(--z-tooltip)",
    }
  : {
      positionAnchor: anchorName,
      positionArea: "top",
      positionTryFallbacks: "flip-block",
      marginBlock: "var(--space-2-5)",
      // Insets resolve against the area `position-area` picked, which spans the viewport: the 8px margin of the handoff.
      insetInline: "var(--space-2)",
      zIndex: "var(--z-tooltip)",
    });
</script>

<template>
  <slot :trigger="triggerBinding" />

  <!--
    P, the popover: positioned, never drawn. The UA's popover box is reset (`inset`, `margin`, `padding`, `border`,
    `background`, `overflow`: `position-area` needs `inset: auto`, and `overflow: auto` would clip the pop-in). No
    `display` on it: an author `display` would override the UA's `:not(:popover-open)` rule and the bubble would always
    show. `translate: 50% 100%` cancels B's rest position, `m.tipIn`'s last keyframe (an engine recipe built for a bubble
    placed by its bottom centre), so B rests exactly where P was placed. It takes no pointer: a click goes through it.
  -->
  <div
    v-if="enabled"
    :id="id"
    ref="popover"
    popover="manual"
    role="tooltip"
    :aria-hidden="describes ? undefined : 'true'"
    data-tooltip
    :data-in-broadcast="inBroadcast || undefined"
    :data-placement="placement"
    class="pointer-events-none [inset:auto] m-0 w-max max-w-[440px] [translate:50%_100%] overflow-visible border-0 bg-transparent p-0"
    :style="style"
  >
    <!-- B, the bubble: looks and animates. The radius is the prototype's 12px, which no token is. -->
    <span
      ref="bubble"
      data-bubble
      class="block w-max max-w-full [transform:translate(-50%,-100%)] rounded-[12px] bg-(--tooltip-bg) px-3 py-1.5 text-center font-body text-xs leading-[1.4] [font-weight:var(--font-weight-strong)] [text-wrap:pretty] text-(--tooltip-text)"
    >
      <slot name="bubble" :hovered="hovered">{{ text }}</slot>
    </span>
  </div>
</template>
