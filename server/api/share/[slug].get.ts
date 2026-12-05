// PUBLIC Route so no AuthenticatedEventHandler

import { findWinnieBySlug } from "~~/server/db/queries/winnie";
import { DEFAULT_LANGUAGE } from "~~/shared/constants";

export default defineEventHandler(async (event) => {
  const { slug } = await getValidatedRouterParams(event, slugParamSchema.parse);
  const found = await findWinnieBySlug(slug);

  if (!found) {
    throw createError(
      { statusCode: 404, statusMessage: "Winnie doesn't exist." },
    );
  }

  const serverNow = await serverTimestamp();
  // The Owner's language, which the Overlay speaks: OBS has no Preference of its own (spec #483, #545). An Owner who
  // never chose counts as English, whatever their browser says. The Shared View speaks its Viewer's and ignores it.
  const language = found.ownerLanguage ?? DEFAULT_LANGUAGE;
  return { winnie: found.winnie, language, serverNow };
});
