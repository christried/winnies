import { playChallenge } from "~~/server/db/queries/in-order";
import { stepLosses } from "~~/server/db/queries/losses";
import { writeToRun } from "~~/server/db/queries/ownership";
import { findWinnieWithChallenges } from "~~/server/db/queries/winnie";
import { postToDiscordAfter } from "~~/server/utils/discord-notifications";
import { INVALID_BAD_REQUEST } from "~~/shared/utils/api-error";

// Records one Loss on a Challenge of a Winnie that tracks Losses (#619): the Workspace's Loss counter.
// Refused while the Winnie doesn't track Losses or the Challenge is Won, and at the bound (`lossRefusal`). A recorded
// Loss posts to Discord after the answer (spec #629); its Undo (`loss.delete.ts`) posts nothing.
//
// In a Gauntlet (spec #698) the Loss that takes the last Life is the Reset (#735): the body carries the Owner's
// confirmation (`confirmReset`), without which it is refused, and which is refused on any other Loss. The Reset's answer
// is the Challenge with the Run it ended and the Winnie as the Reset left it, with the server's clock, as the timer
// routes answer a write that changed every row. A request with no body is a Loss without the confirmation, as before.
export default defineAuthenticatedEventHandler(async (event) => {
  const { id: challengeId } = routeParams(event, idParamSchema);

  const body = await readValidatedBody(event, sent => lossBodySchema.safeParse(sent ?? {}));
  if (!body.success)
    throwValidationError(body.error, INVALID_BAD_REQUEST);
  const confirmReset = body.data.confirmReset ?? false;

  // Another Owner's Challenge is refused, and so is one of a Given up Winnie, which stands still (spec #165)
  // A Loss plays the Challenge: In order (#739) only the topmost Open one
  const updatedChallenge = await writeToRun({ challengeId }, event.context.user.id, async (tx, winnieId) => {
    await playChallenge(tx, winnieId, challengeId);
    return stepLosses(tx, challengeId, 1, confirmReset);
  });
  if (!updatedChallenge)
    throw apiError("challenge-not-updated");

  // The Reset tells Discord how its Run stood, which no read after it can (spec #698, #738); the answer keeps it out
  if (!("endedRun" in updatedChallenge)) {
    postToDiscordAfter(event, updatedChallenge.winnieId, { kind: "loss", challengeId, losses: updatedChallenge.losses });
    return updatedChallenge;
  }

  const { ending, ...reset } = updatedChallenge;
  postToDiscordAfter(event, reset.winnieId, {
    kind: "loss",
    challengeId,
    losses: reset.losses,
    reset: { run: reset.endedRun, ...ending },
  });
  return {
    ...reset,
    winnie: await findWinnieWithChallenges(reset.winnieId),
    serverNow: await serverTimestamp(),
  };
});
