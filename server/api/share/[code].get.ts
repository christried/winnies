// PUBLIC Route so no AuthenticatedEventHandler

import { findWinnieByShareCode } from "~~/server/db/queries/winnie";
import { DEFAULT_LANGUAGE } from "~~/shared/constants";

export default defineEventHandler(async (event) => {
  const { code } = routeParams(event, shareCodeParamSchema);
  const found = await findWinnieByShareCode(code);

  if (!found) {
    throw apiError("winnie-not-found");
  }

  const serverNow = await serverTimestamp();
  // The Owner's language, which the Overlay speaks: OBS has no Preference of its own (spec #483, #545). An Owner who
  // never chose counts as English, whatever their browser says. The Shared View speaks its Viewer's and ignores it.
  const language = found.ownerLanguage ?? DEFAULT_LANGUAGE;
  return { winnie: found.winnie, language, serverNow };
});
