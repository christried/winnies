import type { OverlayPlacement, OverlaySettings, OverlayWidth } from "../../../shared/schemas/overlay-settings";
import type { OverlayLook } from "./look";

/** The card's width at M, in px, in a corner and in the sidebar (`02-tokens.md` "Overlay sizes"). Normal is today's. */
const WIDTH_PX = {
  corner: { narrow: 540, normal: 660, wide: 800 },
  sidebar: { narrow: 440, normal: 520, wide: 620 },
} as const satisfies Record<string, Record<OverlayWidth, number>>;

/**
 * Whether a placement is the sidebar, which runs the source's height, rather than a corner.
 * @param placement where the Overlay sits
 * @returns true for the sidebar on either side
 */
export function isSidebar(placement: OverlayPlacement): boolean {
  return placement.startsWith("sidebar");
}

/**
 * Where the Overlay sits and how wide it is (#690, frame 29c): a corner or the sidebar, narrow, normal or wide. The frame
 * carries the placement as `data-ov-placement`, which `overlay-look.css` reads to set its edges, and its width at M as
 * `--overlay-card-w`; the size's `zoom` scales it with the rest of the card.
 * @param settings the Overlay settings
 * @returns the frame's attributes and custom properties
 */
export function placementLook(settings: OverlaySettings): OverlayLook {
  const widths = isSidebar(settings.placement)
    ? WIDTH_PX.sidebar
    : WIDTH_PX.corner;
  return {
    attrs: {
      "data-ov-placement": settings.placement,
      "data-ov-width": settings.width,
    },
    vars: { "--overlay-card-w": `${widths[settings.width]}px` },
  };
}
