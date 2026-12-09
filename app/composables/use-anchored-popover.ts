import type { ShallowRef } from "vue";
import { anchorPositioningSupported, fallbackPlacement } from "~/utils/anchored-popover";
import { opensAsSheet } from "~/utils/sheet";

// What `UiMenu` and `UiPopover` share (#393, #396): a `popover="manual"` wrapper beside its trigger whose panel opens
// with R04 and closes with R05. Here are the open and close order, the placement (anchor positioning, or the measured
// fallback of `app/utils/anchored-popover.ts`), Esc on the window and the press outside. What differs stays in the
// component: the panel's role and keys, which element takes the first focus, and R04's origin.
//
// Below 640px a panel opens as a sheet instead (#673, `UiSheet`): `sheet` is decided at each opening, the wrapper covers
// the screen for the sheet's scrim and nothing is placed against the trigger. The component draws the sheet and hands
// its surface in as `panel`, so a press on the sheet is inside and one on the scrim is outside.

/** What `close` is told. */
export interface AnchoredPopoverCloseOptions {
  /** The trigger takes the focus before anything else happens. */
  focusTrigger: boolean;
}

/** What the component hands in. */
export interface AnchoredPopoverOptions {
  /** The `popover="manual"` wrapper. */
  popover: Readonly<ShallowRef<HTMLElement | null>>;
  /** The panel inside it, mounted only while open. */
  panel: Readonly<ShallowRef<HTMLElement | null>>;
  /** Which edge of the trigger the panel lines up with. */
  align: () => "start" | "end";
  /** `false` forces the placement fallback; undefined lets the browser's support for anchor positioning decide. */
  anchored: () => boolean | undefined;
  /**
   * `true` keeps the side measured at the opening until the close: the browser's `flip-block` does not run while it is
   * open (#501). Absent, the browser may flip it where the page scrolls or resizes under it.
   */
  holdSide?: () => boolean;
  /** Puts the first focus into the open, placed panel. */
  focusFirst: (panel: HTMLElement) => void;
  /** Called when the panel opened (`true`) or closed (`false`). */
  onToggle?: (open: boolean) => void;
}

/** The fixed offsets of a panel placed without anchor positioning. */
interface Placement {
  /** Pixels from the viewport's top edge. */
  top: number;
  /** Pixels from the viewport's left edge. */
  left: number;
}

// The gap between trigger and panel is the prototype's 12px, `--space-3`, which the margin below spells as the token.
const GAP = 12;

/**
 * The open, place and close logic of a popover anchored to its trigger.
 *
 * @param options the component's elements, its placement props and its first focus
 * @returns the ids, the state, the wrapper's style, the Transition's hooks and the actions
 */
export function useAnchoredPopover(options: AnchoredPopoverOptions) {
  const id = useId();
  const triggerId = `${id}-trigger`;

  // The content is mounted only while `shown`. The popover stays in the top layer until R05 has played: a native
  // `hidePopover()` takes it out at once and the leave would play on nothing. So `close()` flips the flag, the Transition
  // plays the leave, and `finish` hides the popover after it. `popover="manual"`, so the browser's own Esc and light
  // dismiss never hide it early: both, and Tab, are the component's.
  const shown = ref(false);

  // Where the wrapper goes in a browser without anchor positioning: set by `open()` after it measured the panel.
  const fixed = ref<Placement | null>(null);

  // Whether the panel opened as a sheet: a phone's width at the moment it opened.
  const sheet = ref(false);

  const hooks = useMotionTransition({
    enter: (m, el) => m.menuIn(el),
    leave: (m, el) => m.menuOut(el),
  });

  // The side of the trigger an anchored panel opens on, measured by `open()` as the fallback measures it (#430).
  // `flip-block` alone does not do it on a phone: the browser flips only to a fallback that fits on both axes, and a
  // 260px menu lined up with the right edge of a trigger less than 260px from the screen's left edge fits on neither
  // side, so it stayed below, ran off the bottom of the screen, and no scroll reached it. Sideways the browser keeps the
  // panel whole on the page (#376) whichever side it opens on.
  const side = ref<"top" | "bottom">("bottom");

  /**
   * The wrapper's placement. The popover's UA box is reset in the class, and its `margin: auto` with it: the margin here
   * is the gap, applied inside the area `position-area` picks next to the anchor. `flip-block` still moves it to the
   * other side where the page scrolls or resizes under an open panel, unless `holdSide` keeps the side of the opening.
   */
  const placement = computed(() => sheet.value
    ? "position-area:none;inset:0;width:auto;height:auto;max-width:none;max-height:none;margin:0"
    : fixed.value
      ? `position-area:none;margin:0;top:${fixed.value.top}px;left:${fixed.value.left}px`
      : `position-anchor:--${id};position-area:${side.value} ${options.align() === "start"
        ? "span-right"
        : "span-left"};position-try-fallbacks:${options.holdSide?.()
        ? "none"
        : "flip-block"};margin-block:var(--space-3)`);

  // The trigger element the caller drew, found by the id the slot handed out.
  const triggerEl = () => document.getElementById(triggerId);

  const inside = (node: Node | null) => !!node && (!!options.panel.value?.contains(node) || !!triggerEl()?.contains(node));

  /**
   * Esc, anywhere: the panel closes and the trigger has the focus. On the window and not on the panel, because the focus
   * can be on the trigger or on `<body>` while the panel is open (a pointer click on a disabled item or on text).
   * @param event the key press
   */
  function onWindowKeydown(event: KeyboardEvent) {
    if (event.key !== "Escape" || event.defaultPrevented)
      return;
    event.preventDefault();
    close({ focusTrigger: true });
  }

  /**
   * A press outside the panel and its trigger closes it and leaves the focus where the press put it. The trigger is its
   * own toggle: its click closes the panel, so a press on it is ignored here, or the click would open it again.
   * @param event the press
   */
  function onPointerdown(event: PointerEvent) {
    if (!inside(event.target as Node | null))
      close({ focusTrigger: false });
  }

  /**
   * Measures the panel against its trigger and the viewport. With anchor positioning it picks the side; without, it puts
   * the wrapper beside the trigger.
   * @param anchored whether the browser places the panel by its anchor
   */
  function place(anchored: boolean) {
    const trigger = triggerEl();
    const el = options.panel.value;
    if (!trigger || !el)
      return;
    // `offsetWidth` and `offsetHeight` are layout sizes: R04's scale on the first frame must not shrink the measure.
    const { top, left, side: went } = fallbackPlacement(
      trigger.getBoundingClientRect(),
      { width: el.offsetWidth, height: el.offsetHeight },
      { width: document.documentElement.clientWidth, height: document.documentElement.clientHeight },
      {
        side: "below",
        align: options.align(),
        gap: GAP,
      },
    );
    // Both ways the side is known, for a panel that draws an arrow towards its trigger (the note popover, #582).
    side.value = went === "above"
      ? "top"
      : "bottom";
    if (!anchored)
      fixed.value = { top, left };
  }

  /** Opens the popover, mounts and places the panel, and hands it to `focusFirst`. */
  async function open() {
    if (shown.value)
      return;
    // `showPopover` first and the content after: R04 starts when the panel is inserted, and an animation on a
    // `display: none` subtree is not reliably listed.
    const wrapper = options.popover.value;
    sheet.value = opensAsSheet();
    if (wrapper && !wrapper.matches(":popover-open"))
      wrapper.showPopover();
    shown.value = true;
    options.onToggle?.(true);
    window.addEventListener("keydown", onWindowKeydown);
    document.addEventListener("pointerdown", onPointerdown);
    await nextTick();
    const el = options.panel.value;
    if (!el)
      return;
    // Closed and opened again before the leave began: the same panel is still there, and `close` made it inert.
    el.inert = false;
    if (!sheet.value)
      place(options.anchored() ?? anchorPositioningSupported());
    await nextTick();
    options.focusFirst(el);
  }

  /**
   * Closes the panel. With `focusTrigger` the trigger takes the focus FIRST, before anything the caller goes on to do: a
   * Rename that focuses its input afterwards would lose the focus to a later one, and a modal that Delete opens returns
   * its focus to whatever held it when it opened, which must be the trigger.
   * @param closing whether the trigger takes the focus
   */
  function close(closing: AnchoredPopoverCloseOptions) {
    if (!shown.value)
      return;
    if (closing.focusTrigger)
      triggerEl()?.focus();
    if (options.panel.value)
      options.panel.value.inert = true;
    shown.value = false;
    options.onToggle?.(false);
    removeListeners();
  }

  /** After the leave: R05 has played, so the popover leaves the top layer. Nothing here touches the focus. */
  function finish() {
    // Opened again during the leave: the popover stays.
    if (shown.value)
      return;
    const wrapper = options.popover.value;
    if (wrapper?.matches(":popover-open"))
      wrapper.hidePopover();
  }

  /** Takes the window's Esc and the document's pointerdown off again: on a close, and on an unmount in the middle of the leave. */
  function removeListeners() {
    window.removeEventListener("keydown", onWindowKeydown);
    document.removeEventListener("pointerdown", onPointerdown);
  }

  /** The trigger's click: closes an open panel with the focus on the trigger, opens a closed one. */
  function toggle() {
    if (shown.value)
      close({ focusTrigger: true });
    else
      void open();
  }

  // A caller that deletes its own row (a Challenge's Delete) unmounts the popover in the middle of the leave.
  onBeforeUnmount(removeListeners);

  return {
    /** The wrapper's id, which `aria-controls` names. */
    id,
    /** The id the caller's trigger carries. */
    triggerId,
    /** Whether the panel is open. */
    shown: readonly(shown),
    /** Whether it opened as a sheet (below 640px). */
    sheet: readonly(sheet),
    /** The side of the trigger the panel opened on, as measured at the opening. */
    side: readonly(side),
    /** The wrapper's inline style. */
    placement,
    /** The trigger's inline style: the anchor the panel is placed against. */
    anchorStyle: `anchor-name: --${id}`,
    /** R04 and R05 as the hooks of the panel's `<Transition :css="false">`. */
    hooks,
    /** Whether a node is in the panel or its trigger. */
    inside,
    open,
    close,
    /** For the Transition's `@after-leave`. */
    finish,
    toggle,
  };
}
