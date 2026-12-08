import { stepLosses } from "~~/server/db/queries/losses";
import { challengeBelongsTo } from "~~/server/db/queries/ownership";

// Takes one Loss back (#619): only the toast's Undo after a recorded Loss asks for it.
// Refused while the Winnie doesn't track Losses or the Challenge is Won, and at the bound (`lossRefusal`).
export default defineAuthenticatedEventHandler(async (event) => {
  const { id: challengeId } = routeParams(event, idParamSchema);

  const ownsChallenge = await challengeBelongsTo(challengeId, event.context.user.id);
  if (!ownsChallenge)
    throw apiError("not-your-challenge");

  const updatedChallenge = await stepLosses(challengeId, -1);
  if (!updatedChallenge)
    throw apiError("challenge-not-updated");

  return updatedChallenge;
});
