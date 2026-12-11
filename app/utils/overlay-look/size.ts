import type { OverlaySettings } from "../../../shared/schemas/overlay-settings";
import type { OverlayLook } from "./look";
import { NO_LOOK } from "./look";

/**
 * The Overlay's size as one scale factor of the whole card (#690, `02-tokens.md` "Overlay sizes"): the card's frame
 * takes it as its `zoom`, so every length grows together, and keeps its 48 px safe margin. M is today's 1.
 * @param _settings the Overlay settings
 * @returns the factor; 1 until #690 drives it (`OVERLAY_SIZE_SCALE`)
 */
export function overlayScale(_settings: OverlaySettings): number {
  return 1;
}

/**
 * What the size does to the card's frame besides its scale (#690).
 * @param _settings the Overlay settings
 * @returns the frame's attributes and custom properties; nothing yet
 */
export function sizeLook(_settings: OverlaySettings): OverlayLook {
  return NO_LOOK;
}
