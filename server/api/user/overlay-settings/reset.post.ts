import { resetOverlaySettings } from "~~/server/db/queries/overlay-settings";

// Reset to default (spec #477, #688): every one of the signed-in Owner's Overlay settings back to today's look. The
// answer is every field.
export default defineAuthenticatedEventHandler(event => resetOverlaySettings(event.context.user.id));
