import type { OverlaySettings } from "../../../shared/schemas/overlay-settings";
import type { OverlayLook } from "./look";

/**
 * The Overlay's size as one scale factor of the whole card (#690, `02-tokens.md` "Overlay sizes"): the card's frame
 * takes it as its `zoom`, so every length grows together, and keeps its 48 px safe margin. M is today's 1.
 * @param settings the Owner's choices, of which the size counts: a percent from 80 to 140 (#827)
 * @returns the factor: 0.8 at S, 1 at M, 1.15 at 115 %, 1.4 at XL
 */
export function overlayScale(settings: OverlaySettings): number {
  return settings.size / 100;
}

/**
 * What the size does to the card's frame besides its scale (#690): it names the size, for the component tests and the unit tests.
 * @param settings the Overlay settings
 * @returns the frame's attributes
 */
export function sizeLook(settings: OverlaySettings): OverlayLook {
  return {
    attrs: {
      "data-ov-size": String(settings.size),
    },
    vars: {},
  };
}
