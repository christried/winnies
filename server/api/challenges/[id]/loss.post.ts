import { stepLosses } from "~~/server/db/queries/losses";
import { writeToRun } from "~~/server/db/queries/ownership";
import { postToDiscordAfter } from "~~/server/utils/discord-notifications";

// Records one Loss on a Challenge of a Winnie that tracks Losses (#619): the Workspace's Loss counter.
// Refused while the Winnie doesn't track Losses or the Challenge is Won, and at the bound (`lossRefusal`). A recorded
// Loss posts to Discord after the answer (spec #629); its Undo (`loss.delete.ts`) posts nothing.
export default defineAuthenticatedEventHandler(async (event) => {
  const { id: challengeId } = routeParams(event, idParamSchema);

  // Another Owner's Challenge is refused, and so is one of a Given up Winnie, which stands still (spec #165)
  const updatedChallenge = await writeToRun({ challengeId }, event.context.user.id, tx => stepLosses(tx, challengeId, 1));
  if (!updatedChallenge)
    throw apiError("challenge-not-updated");

  postToDiscordAfter(event, updatedChallenge.winnieId, {
    firstCompleted: false,
    loss: { challengeId, losses: updatedChallenge.losses },
  });

  return updatedChallenge;
});
