import type { OverlaySettings } from "../../../shared/schemas/overlay-settings";
import type { OverlayLook } from "./look";
import { NO_LOOK } from "./look";

/**
 * Where the Overlay sits and how wide it is (#690): a corner or the sidebar, narrow, normal or wide.
 * @param _settings the Overlay settings
 * @returns the frame's attributes and custom properties; nothing yet
 */
export function placementLook(_settings: OverlaySettings): OverlayLook {
  return NO_LOOK;
}
