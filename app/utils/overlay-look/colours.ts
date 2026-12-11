import type { OverlaySettings } from "../../../shared/schemas/overlay-settings";
import type { OverlayLook } from "./look";
import { NO_LOOK } from "./look";

/**
 * The Overlay's background and colours (#692): the light card, the dark card with its outer ring or transparent, the card's opacity, the palette and an own accent, as the card's `--ov-*` colours.
 * @param _settings the Overlay settings
 * @returns the frame's attributes and custom properties; nothing yet
 */
export function coloursLook(_settings: OverlaySettings): OverlayLook {
  return NO_LOOK;
}
