import type { OverlaySettings } from "../../../shared/schemas/overlay-settings";
import type { OverlayLook } from "./look";
import { OVERLAY_SIZE_SCALE } from "../../../shared/schemas/overlay-settings";

/**
 * The Overlay's size as one scale factor of the whole card (#690, `02-tokens.md` "Overlay sizes"): the card's frame
 * takes it as its `zoom`, so every length grows together, and keeps its 48 px safe margin. M is today's 1.
 * @param settings the Owner's choices, of which the size counts
 * @returns the factor: S 0.8, M 1, L 1.2, XL 1.4
 */
export function overlayScale(settings: OverlaySettings): number {
  return OVERLAY_SIZE_SCALE[settings.size];
}

/**
 * What the size does to the card's frame besides its scale (#690): it names the size, for the component tests and the unit tests.
 * @param settings the Overlay settings
 * @returns the frame's attributes
 */
export function sizeLook(settings: OverlaySettings): OverlayLook {
  return {
    attrs: { "data-ov-size": settings.size },
    vars: {},
  };
}
