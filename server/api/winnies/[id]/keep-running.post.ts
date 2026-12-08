import { winnieBelongsTo } from "~~/server/db/queries/ownership";
import { holdStillRunning } from "~~/server/db/queries/timer";
import { findWinnieWithChallenges } from "~~/server/db/queries/winnie";

// Keep running (Still running?, #622): holds the question for 30 minutes, for every tab and device of the Owner.
export default defineAuthenticatedEventHandler(async (event) => {
  const { id: winnieId } = routeParams(event, idParamSchema);

  const ownsWinnie = await winnieBelongsTo(winnieId, event.context.user.id);

  if (!ownsWinnie)
    throw apiError("not-your-winnie");

  const [held] = await holdStillRunning(winnieId);

  return {
    changed: Boolean(held),
    winnie: await findWinnieWithChallenges(winnieId),
    serverNow: await serverTimestamp(),
  };
});
