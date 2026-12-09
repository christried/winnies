import { stepLosses } from "~~/server/db/queries/losses";
import { challengeBelongsTo, challengeIsGivenUp } from "~~/server/db/queries/ownership";

// Takes one Loss back (#619): only the toast's Undo after a recorded Loss asks for it.
// Refused while the Winnie doesn't track Losses or the Challenge is Won, and at the bound (`lossRefusal`).
export default defineAuthenticatedEventHandler(async (event) => {
  const { id: challengeId } = routeParams(event, idParamSchema);

  const ownsChallenge = await challengeBelongsTo(challengeId, event.context.user.id);
  if (!ownsChallenge)
    throw apiError("not-your-challenge");

  // A Given up Winnie stands still (spec #165)
  if (await challengeIsGivenUp(challengeId))
    throw apiError("winnie-given-up");

  const updatedChallenge = await stepLosses(challengeId, -1);
  if (!updatedChallenge)
    throw apiError("challenge-not-updated");

  return updatedChallenge;
});
