import { stepLosses } from "~~/server/db/queries/losses";
import { challengeBelongsTo, challengeIsGivenUp } from "~~/server/db/queries/ownership";
import { postToDiscordAfter } from "~~/server/utils/discord-notifications";

// Records one Loss on a Challenge of a Winnie that tracks Losses (#619): the Workspace's Loss counter.
// Refused while the Winnie doesn't track Losses or the Challenge is Won, and at the bound (`lossRefusal`). A recorded
// Loss posts to Discord after the answer (spec #629); its Undo (`loss.delete.ts`) posts nothing.
export default defineAuthenticatedEventHandler(async (event) => {
  const { id: challengeId } = routeParams(event, idParamSchema);

  const ownsChallenge = await challengeBelongsTo(challengeId, event.context.user.id);
  if (!ownsChallenge)
    throw apiError("not-your-challenge");

  // A Given up Winnie stands still (spec #165)
  if (await challengeIsGivenUp(challengeId))
    throw apiError("winnie-given-up");

  const updatedChallenge = await stepLosses(challengeId, 1);
  if (!updatedChallenge)
    throw apiError("challenge-not-updated");

  postToDiscordAfter(event, updatedChallenge.winnieId, {
    firstCompleted: false,
    loss: { challengeId, losses: updatedChallenge.losses },
  });

  return updatedChallenge;
});
