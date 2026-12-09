import { writeToRun } from "~~/server/db/queries/ownership";
import { resetChallengeTimer, startChallengeAndWinnieTimers, stopChallengeTimer } from "~~/server/db/queries/timer";
import { findWinnieWithChallenges } from "~~/server/db/queries/winnie";

export default defineAuthenticatedEventHandler(async (event) => {
  const { id: challengeId } = routeParams(event, idParamSchema);

  const requestBody = await readValidatedBody(event, timerActionSchema.safeParse);
  if (!requestBody.success)
    throwValidationError(requestBody.error);
  const { action } = requestBody.data;

  // Another Owner's Challenge is refused, and so is one of a Given up Winnie, which stands still (spec #165)
  const { changed, winnieId } = await writeToRun({ challengeId }, event.context.user.id, async (tx, winnieId) => {
    if (action === "reset") {
      return {
        changed: Boolean(await resetChallengeTimer(tx, challengeId)),
        winnieId,
      };
    }

    const [touched] = action === "start"
      ? await startChallengeAndWinnieTimers(tx, challengeId)
      : await stopChallengeTimer(tx, challengeId);
    return {
      changed: Boolean(touched),
      winnieId,
    };
  });

  if (action === "reset") {
    return {
      changed,
      serverNow: await serverTimestamp(),
    };
  }

  return {
    changed,
    winnie: await findWinnieWithChallenges(winnieId),
    serverNow: await serverTimestamp(),
  };
});
