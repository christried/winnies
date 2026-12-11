import type { OverlaySettings } from "../../../shared/schemas/overlay-settings";
import type { OverlayLook } from "./look";
import { NO_LOOK } from "./look";

/**
 * What shows (#689): which parts the card and its rows render is in their templates; this is what the frame needs besides, such as the tightened rows without Challenge Timers. Winniebert (#694) and the Players (#695) read their switches the same way.
 * @param _settings the Overlay settings
 * @returns the frame's attributes and custom properties; nothing yet
 */
export function showsLook(_settings: OverlaySettings): OverlayLook {
  return NO_LOOK;
}
