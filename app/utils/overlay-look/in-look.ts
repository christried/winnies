import type { OverlaySettings } from "../../../shared/schemas/overlay-settings";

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
  return {
    ...settings,
    showFaces: false,
    showWinniebert: false,
    confetti: false,
  };
}
