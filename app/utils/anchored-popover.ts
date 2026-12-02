// What every popover anchored to a trigger shares (#393): the support check for anchor positioning, and where the box
// goes in a browser without it. `ui/menu.vue` and `ui/tooltip.vue` read the DOM into these arguments; a third popover
// (#396, #397) does the same. Explicit imports only and no Vue, so a node test runs it.

/**
 * Whether the browser can place a box by anchor. Read when a popover opens, never at import: the server has no `CSS`.
 *
 * @returns true where `position-area` is a property, the one an anchored popover's style places it with
 */
export function anchorPositioningSupported(): boolean {
  return typeof CSS !== "undefined" && CSS.supports("position-area", "top");
}

/** A width and a height in pixels. */
export interface PopoverSize {
  width: number;
  height: number;
}

/** A rectangle in viewport pixels, as `getBoundingClientRect` gives it. */
export interface PopoverRect {
  top: number;
  left: number;
  right: number;
  bottom: number;
}

/** The least distance, in px, of a popover from the viewport's edges in a browser without anchor positioning. */
export const FALLBACK_MARGIN = 8;

/** How a popover sits beside its trigger when nothing anchors it. */
export interface FallbackOptions {
  /** The side it goes to when it fits there. It flips to the other side only where it fits there and not here. */
  side: "above" | "below";
  /** `start` lines up the left edges, `end` the right edges, `center` the centres. */
  align: "start" | "center" | "end";
  /** The space between trigger and popover. */
  gap: number;
  /** The least distance to the viewport's edges; `FALLBACK_MARGIN` when absent. */
  margin?: number;
}

/**
 * The fixed `top` and `left` of a popover in a browser without anchor positioning: on the wanted side of the trigger, on
 * the other side where it fits there and not on the wanted one, lined up as `align` says and kept inside the viewport
 * sideways.
 *
 * @param trigger the trigger's box
 * @param size the popover's layout size
 * @param viewport the viewport's width and height
 * @param options the side, the alignment, the gap and the margin
 * @returns the offsets for `position: fixed`, and the side the popover went to
 */
export function fallbackPlacement(
  trigger: PopoverRect,
  size: PopoverSize,
  viewport: PopoverSize,
  options: FallbackOptions,
): { top: number; left: number; side: "above" | "below" } {
  const { gap, align, margin = FALLBACK_MARGIN } = options;
  const below = trigger.bottom + gap;
  const above = trigger.top - gap - size.height;
  const fits = {
    above: above >= margin,
    below: below + size.height <= viewport.height - margin,
  };
  const other = options.side === "below"
    ? "above"
    : "below";
  const side = !fits[options.side] && fits[other]
    ? other
    : options.side;
  const wanted = align === "start"
    ? trigger.left
    : align === "end"
      ? trigger.right - size.width
      : trigger.left + (trigger.right - trigger.left) / 2 - size.width / 2;
  const left = Math.max(margin, Math.min(wanted, viewport.width - size.width - margin));
  return {
    top: side === "below"
      ? below
      : above,
    left,
    side,
  };
}
