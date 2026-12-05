// What a tooltip decides without the DOM (#311): the delay and the gap the handoff gives, and the join of two
// `anchor-name` lists on one trigger. The support check for anchor positioning and where a bubble goes in a browser that
// cannot anchor it are `anchored-popover`'s, shared with the menu (#393). Explicit imports only, so a node test runs it.
import type { InjectionKey, Ref, StyleValue } from "vue";
import { normalizeStyle } from "vue";

/**
 * Switches off every tooltip below the component that provides it while it is true: a list while one of its rows is
 * dragged or picked up, so no bubble sits under the pointer in the way of the reorder (#495, story 48).
 */
export const TOOLTIPS_OFF: InjectionKey<Readonly<Ref<boolean>>> = Symbol("tooltips-off");

/** R10: the pause of a resting mouse before the bubble shows. */
export const TOOLTIP_DELAY_MS = 450;
/** The space between the bubble and its trigger (the prototype's `top - 10`). */
export const TOOLTIP_GAP = 10;

const DASHED = "anchor-name";
const CAMEL = "anchorName";

/**
 * A trigger can anchor more than one popover: a menu's `anchor-name` and the tooltip's. `anchor-name` is a list, so the
 * tooltip's name is appended to the caller's instead of replacing it.
 *
 * @param style the caller's `style` binding: a string, an object, an array of both, or nothing
 * @param own the tooltip's own name, such as `--tip-v-0`
 * @returns the caller's other properties as given, and one `anchor-name` key that holds every name once
 */
export function joinAnchorNames(style: StyleValue | undefined, own: string): Record<string, string> {
  // Wrapped in an array so a lone string is parsed too: `normalizeStyle` returns a string as it is.
  const merged = normalizeStyle([style]) as Record<string, string | number>;
  const { [DASHED]: dashed, [CAMEL]: camel, ...rest } = merged;
  const names = [dashed, camel, own]
    .flatMap(list => list === undefined
      ? []
      : String(list).split(","))
    .map(name => name.trim())
    .filter(Boolean);
  return {
    ...rest as Record<string, string>,
    [DASHED]: [
      ...new Set(names),
    ].join(", "),
  };
}

/**
 * A control's tooltip (#510): what the bubble says, and whether it describes the control. A bubble that only repeats the
 * control's name does not (a screen reader would hear the name twice); one that adds something does.
 */
export interface TooltipWords {
  /** The bubble's text. */
  text: string;
  /** `UiTooltip`'s `describes`: the control's `aria-describedby` points at the bubble. */
  describes: boolean;
}

/** What `UiTooltip` hands its slot: bound onto the one element that triggers the bubble. */
export interface TooltipTrigger {
  /** The bubble's id: the trigger is described by it, and its accessible name stays its own. Absent when the bubble only repeats the name. */
  "aria-describedby"?: string;
  /** The name the bubble anchors to. A caller that has its own `anchor-name` joins the two with `joinAnchorNames`. */
  "style": { "anchor-name": string };
  "onPointerenter": (event: PointerEvent) => void;
  "onPointerleave": () => void;
  "onPointerdown": () => void;
  "onFocus": (event: FocusEvent) => void;
  "onBlur": () => void;
}
