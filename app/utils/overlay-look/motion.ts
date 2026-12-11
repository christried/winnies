import type { OverlaySettings } from "../../../shared/schemas/overlay-settings";
import type { OverlayLook } from "./look";
import { NO_LOOK } from "./look";

/**
 * How much the Overlay moves (#693): Full or Calm, and the confetti on Won and Complete.
 * @param _settings the Overlay settings
 * @returns the frame's attributes and custom properties; nothing yet
 */
export function motionLook(_settings: OverlaySettings): OverlayLook {
  return NO_LOOK;
}
