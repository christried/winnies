import type { OverlaySettings } from "../../../shared/schemas/overlay-settings";
import type { OverlayLook } from "./look";
import { NO_LOOK } from "./look";

/** The attributes of the Overlay's motion settings, as the surface's root carries them (`MOTION_SETTING_ATTRIBUTES`). */
export interface OverlayMotionAttrs {
  /** The Calm preset of the token file and the motion engine, or no attribute under Full */
  "data-motion-preset": "calm" | null;
  /** The confetti off (`--particle-count: 0`), or no attribute while it is on */
  "data-confetti": "off" | null;
}

/**
 * How much the Overlay moves (#693): Full or Calm, and the confetti on Won and Complete. Motion is no look of the card's
 * frame: it is the surface's, on the element that holds it (`overlayMotion`), where the token file turns it into the
 * motion knobs and the engine reads it. The card's rules for Calm (`overlay-look.css`) read it from there.
 * @param _settings the Overlay settings
 * @returns nothing for the frame
 */
export function motionLook(_settings: OverlaySettings): OverlayLook {
  return NO_LOOK;
}

/**
 * The attributes a host puts on the Overlay's surface root for the Owner's motion settings (#693, Part 9): the Overlay
 * page on its `<body>`, the settings page's preview on its part. Calm is `data-motion-preset="calm"`, the one source of
 * truth the token file's Calm knobs and the engine's calm variants read; the confetti off is `data-confetti="off"`.
 * Both set `--particle-count: 0`. A null value leaves the attribute out, as Vue and `useHead` do.
 * @param settings the Owner's choices, or the defaults
 * @returns the surface root's attributes
 */
export function overlayMotion(settings: Pick<OverlaySettings, "motion" | "confetti">): OverlayMotionAttrs {
  return {
    "data-motion-preset": settings.motion === "calm"
      ? "calm"
      : null,
    "data-confetti": settings.confetti
      ? null
      : "off",
  };
}
