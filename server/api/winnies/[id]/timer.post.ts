import { writeToRun } from "~~/server/db/queries/ownership";
import { pauseWinnieAsOfAloneSince, startWinnieTimer, stopWinnieTimer } from "~~/server/db/queries/timer";
import { findWinnieWithChallenges } from "~~/server/db/queries/winnie";

export default defineAuthenticatedEventHandler(async (event) => {
  const { id: winnieId } = routeParams(event, idParamSchema);

  const requestBody = await readValidatedBody(event, winnieTimerActionSchema.safeParse);
  if (!requestBody.success)
    throwValidationError(requestBody.error);

  const { action, aloneSince } = requestBody.data;

  // Another Owner's Winnie is refused, and so is a Given up one, which stands still (spec #165)
  const touched = await writeToRun({ winnieId }, event.context.user.id, async (tx) => {
    // Pause from Still running? (#622): only as of the stored alone-since moment
    if (action === "stop" && aloneSince !== undefined) {
      const paused = await pauseWinnieAsOfAloneSince(tx, winnieId, new Date(aloneSince));
      if (!paused)
        throw apiError("not-alone-since");
      return paused;
    }

    const [started] = action === "start"
      ? await startWinnieTimer(tx, winnieId)
      : await stopWinnieTimer(tx, winnieId);
    return started;
  });

  return {
    changed: Boolean(touched),
    winnie: await findWinnieWithChallenges(winnieId),
    serverNow: await serverTimestamp(),
  };
});
