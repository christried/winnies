import type { OverlaySettings, OverlaySettingsPatch } from "../../../shared/schemas/overlay-settings";

// How the Overlay settings page keeps its settings while writes are on their way (#688, frame 29a's notes): each change
// shows at once and is written on its own; a failed write puts its control back, and only its own. Writes can overlap,
// so the page keeps two copies: the settings in hand, which the controls and the preview show, and the saved ones, as
// the server last confirmed each field.

/**
 * The fields a write changes.
 * @param patch the write
 * @returns its fields
 */
function fieldsOf(patch: OverlaySettingsPatch) {
  return Object.keys(patch) as (keyof OverlaySettings)[];
}

/**
 * The saved settings once a write landed: its fields as the server answered them, the rest as they were, since a
 * write still on its way may have changed them in hand.
 * @param saved the saved settings before
 * @param answer the server's answer, every field
 * @param patch the write that landed
 * @returns the saved settings after
 */
export function savedAfterWrite(saved: OverlaySettings, answer: OverlaySettings, patch: OverlaySettingsPatch): OverlaySettings {
  const next = { ...saved };
  for (const field of fieldsOf(patch))
    Object.assign(next, { [field]: answer[field] });
  return next;
}

/**
 * The settings in hand once a write failed: its fields go back to the saved ones, unless a later change has taken one
 * of them on since, which stays.
 * @param shown the settings in hand
 * @param saved the saved settings
 * @param patch the write that failed
 * @returns the settings in hand after
 */
export function shownAfterFailedWrite(shown: OverlaySettings, saved: OverlaySettings, patch: OverlaySettingsPatch): OverlaySettings {
  const next = { ...shown };
  for (const field of fieldsOf(patch)) {
    if (shown[field] === patch[field])
      Object.assign(next, { [field]: saved[field] });
  }
  return next;
}
