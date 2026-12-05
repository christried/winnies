import { winnieBelongsTo } from "~~/server/db/queries/ownership";
import { startWinnieTimer, stopWinnieTimer } from "~~/server/db/queries/timer";
import { findWinnieWithChallenges } from "~~/server/db/queries/winnie";

export default defineAuthenticatedEventHandler(async (event) => {
  const { id: winnieId } = routeParams(event, idParamSchema);

  const requestBody = await readValidatedBody(event, timerActionSchema.safeParse);
  if (!requestBody.success)
    throwValidationError(requestBody.error);

  const ownsWinnie = await winnieBelongsTo(winnieId, event.context.user.id);

  if (!ownsWinnie)
    throw apiError("not-your-winnie");

  const [touched] = requestBody.data.action === "start"
    ? await startWinnieTimer(winnieId)
    : await stopWinnieTimer(winnieId);

  return {
    changed: Boolean(touched),
    winnie: await findWinnieWithChallenges(winnieId),
    serverNow: await serverTimestamp(),
  };
});
