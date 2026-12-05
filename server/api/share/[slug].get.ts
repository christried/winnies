// PUBLIC Route so no AuthenticatedEventHandler

import { findWinnieBySlug } from "~~/server/db/queries/winnie";

export default defineEventHandler(async (event) => {
  const { slug } = routeParams(event, slugParamSchema);
  const winnie = await findWinnieBySlug(slug);

  if (!winnie) {
    throw apiError("winnie-not-found");
  }

  const serverNow = await serverTimestamp();
  return { winnie, serverNow };
});
