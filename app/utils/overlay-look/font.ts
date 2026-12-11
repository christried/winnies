import type { OverlaySettings } from "../../../shared/schemas/overlay-settings";
import type { OverlayLook } from "./look";
import { NO_LOOK } from "./look";

/**
 * The Overlay's font (#691): the display face of its names, games, timers and pills; the Win Conditions stay M PLUS Rounded 1c.
 * @param _settings the Overlay settings
 * @returns the frame's attributes and custom properties; nothing yet
 */
export function fontLook(_settings: OverlaySettings): OverlayLook {
  return NO_LOOK;
}
