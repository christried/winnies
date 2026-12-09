import { winnieBelongsTo, winnieIsGivenUp } from "~~/server/db/queries/ownership";
import { pauseWinnieAsOfAloneSince, startWinnieTimer, stopWinnieTimer } from "~~/server/db/queries/timer";
import { findWinnieWithChallenges } from "~~/server/db/queries/winnie";

export default defineAuthenticatedEventHandler(async (event) => {
  const { id: winnieId } = routeParams(event, idParamSchema);

  const requestBody = await readValidatedBody(event, winnieTimerActionSchema.safeParse);
  if (!requestBody.success)
    throwValidationError(requestBody.error);

  const ownsWinnie = await winnieBelongsTo(winnieId, event.context.user.id);

  if (!ownsWinnie)
    throw apiError("not-your-winnie");

  // A Given up Winnie stands still (spec #165)
  if (await winnieIsGivenUp(winnieId))
    throw apiError("winnie-given-up");

  const { action, aloneSince } = requestBody.data;
  let touched: { id: string } | undefined;

  // Pause from Still running? (#622): only as of the stored alone-since moment
  if (action === "stop" && aloneSince !== undefined) {
    touched = await pauseWinnieAsOfAloneSince(winnieId, new Date(aloneSince));
    if (!touched)
      throw apiError("not-alone-since");
  }
  else {
    [touched] = action === "start"
      ? await startWinnieTimer(winnieId)
      : await stopWinnieTimer(winnieId);
  }

  return {
    changed: Boolean(touched),
    winnie: await findWinnieWithChallenges(winnieId),
    serverNow: await serverTimestamp(),
  };
});
