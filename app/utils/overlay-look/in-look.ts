import type { Look } from "../../../shared/constants";
import type { OverlaySettings } from "../../../shared/schemas/overlay-settings";

/** A setting of the Overlay that is a switch. */
export type OverlaySwitch = { [K in keyof OverlaySettings]: OverlaySettings[K] extends boolean ? K : never }[keyof OverlaySettings];

/**
 * What the Minimal Look never draws on the Overlay, whatever its switch (spec #653, #720): the Faces, Winniebert and the
 * confetti. The one list: the Overlay, the settings page's preview and the switches the page shows all read it.
 */
const NOT_IN_MINIMAL: readonly OverlaySwitch[] = ["showFaces", "showWinniebert", "confetti"];

/**
 * Whether the Overlay's Look draws the part a switch turns on or off; where it does not, the page hides the switch.
 * @param look the Overlay's Look
 * @param field the switch
 * @returns false for what Minimal leaves out, else true
 */
export function lookDraws(look: Look, field: OverlaySwitch): boolean {
  return look !== "minimal" || !NOT_IN_MINIMAL.includes(field);
}

/**
 * The Overlay settings as the Overlay's own Look draws them (spec #653, #720): Minimal shows no Faces, no Winniebert and
 * no confetti, whatever their switches say. A copy: the switches the Owner chose stay as they are, so Kawaii shows them
 * again. The Overlay and the settings page's preview read the settings through it before every other part of the look.
 * @param settings the Owner's settings, or the ones in hand on the settings page
 * @returns the settings the card, its motion and its pages read
 */
export function overlayInLook<T extends OverlaySettings>(settings: T): T {
  if (settings.look !== "minimal")
    return settings;
  const drawn = { ...settings };
  for (const field of NOT_IN_MINIMAL)
    drawn[field] = false;
  return drawn;
}
