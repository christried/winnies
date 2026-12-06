import { winnieBelongsTo } from "~~/server/db/queries/ownership";
import { findWinnieWithChallenges } from "~~/server/db/queries/winnie";

export default defineAuthenticatedEventHandler(async (event) => {
  const { id: winnieId } = routeParams(event, idParamSchema);
  const ownerId = event.context.user.id;

  const ownsWinnie = await winnieBelongsTo(winnieId, ownerId);

  if (!ownsWinnie) {
    throw apiError("not-your-winnie");
  }

  return findWinnieWithChallenges(winnieId);
});
