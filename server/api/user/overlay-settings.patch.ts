import { writeOverlaySettings } from "~~/server/db/queries/overlay-settings";
import { overlaySettingsPatchSchema } from "~~/shared/schemas/overlay-settings";

// A write of some of the signed-in Owner's Overlay settings (spec #477, #688): each control of the settings page saves
// its own field. A value out of its range, a key a field does not have and a field the settings do not have refuse the
// whole write, which changes nothing. The answer is every field, as saved.
export default defineAuthenticatedEventHandler(async (event) => {
  const result = await readValidatedBody(event, overlaySettingsPatchSchema.safeParse);

  if (!result.success)
    throwValidationError(result.error);

  return writeOverlaySettings(event.context.user.id, result.data);
});
