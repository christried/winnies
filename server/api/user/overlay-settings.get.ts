import { readOverlaySettings } from "~~/server/db/queries/overlay-settings";

// The signed-in Owner's Overlay settings (spec #477, #688): their own and nobody else's, made with the defaults the
// first time they are read.
export default defineAuthenticatedEventHandler(event => readOverlaySettings(event.context.user.id));
