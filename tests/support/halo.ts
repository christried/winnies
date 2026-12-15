// The keyboard focus ring Halo (#697, frames 28a–28c, 02-tokens.md) as a person sees it: a ring of `--focus-ring`, the gap
// between it and the control filled with `--focus-halo`, and how far out it reaches on each side. A control draws it in
// one of two ways, and this reads both: round a control with a clay lip or a shadow of its own, a ring of its own
// (`::after`) that takes the lip in; round any other, its outline with the halo as a shadow. The component tests call it in the
// page, the e2e specs pass it to `evaluate`, so it uses nothing from outside its own body.

/** What a focused control's Halo looks like: computed colours, and lengths in px. */
export interface Halo {
  /** The ring's colour. */
  ring: string;
  /** The colour that fills the gap between the ring and the control. */
  halo: string;
  /** The ring's width. */
  width: number;
  /** The gap's width, which the halo fills. */
  gap: number;
  /** How far the ring's outer edge lies outside the control's box on each side. The bottom also takes the lip in. */
  reach: { top: number; right: number; bottom: number; left: number };
}

/**
 * The Halo a focused control draws, or `null` when it draws none.
 *
 * @param element the control, focused by the keyboard or wearing the component tests' `is-focus`
 * @returns its Halo
 */
export function haloOf(element: Element): Halo | null {
  const px = (value: string) => Number.parseFloat(value) || 0;
  // A computed shadow list: "rgb(255, 255, 255) 0px 0px 0px 3px inset, …". Commas inside a colour are not separators.
  const shadows = (value: string) => value === "none"
    ? []
    : value.split(/,(?![^(]*\))/).map((shadow) => {
        const colour = /(?:rgba?|color)\([^)]*\)/.exec(shadow)?.[0] ?? "";
        const lengths = shadow.replace(colour, "").trim().split(/\s+/).filter(part => part.endsWith("px")).map(px);
        return {
          colour,
          spread: lengths[3] ?? 0,
          inset: shadow.includes("inset"),
        };
      });

  const ring = getComputedStyle(element, "::after");
  if (ring.content !== "none" && ring.borderTopStyle === "solid") {
    const fill = shadows(ring.boxShadow).find(shadow => shadow.inset);
    return {
      ring: ring.borderTopColor,
      halo: fill?.colour ?? "",
      width: px(ring.borderTopWidth),
      gap: fill?.spread ?? 0,
      reach: {
        top: -px(ring.top),
        right: -px(ring.right),
        bottom: -px(ring.bottom),
        left: -px(ring.left),
      },
    };
  }

  const own = getComputedStyle(element);
  if (own.outlineStyle !== "solid" || px(own.outlineWidth) === 0)
    return null;
  const gap = px(own.outlineOffset);
  const fill = shadows(own.boxShadow).find(shadow => !shadow.inset && shadow.spread === gap);
  const reach = gap + px(own.outlineWidth);
  return {
    ring: own.outlineColor,
    halo: fill?.colour ?? "",
    width: px(own.outlineWidth),
    gap,
    reach: {
      top: reach,
      right: reach,
      bottom: reach,
      left: reach,
    },
  };
}
