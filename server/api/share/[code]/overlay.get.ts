// PUBLIC Route so no AuthenticatedEventHandler

import { overlaySettingsByShareCode } from "~~/server/db/queries/overlay-settings";

// The Overlay's snapshot (spec #477, #688): the Shared View's, with its Owner's Overlay settings, which the Overlay
// takes with its next poll, as it takes their language. It names no Owner; an Owner who never chose has the defaults.
export default defineEventHandler(async (event) => {
  const { code } = routeParams(event, shareCodeParamSchema);
  const [snapshot, overlaySettings] = await Promise.all([
    shareSnapshot(code),
    overlaySettingsByShareCode(code),
  ]);
  return { ...snapshot, overlaySettings };
});
