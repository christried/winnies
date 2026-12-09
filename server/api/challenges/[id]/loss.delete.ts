import { stepLosses } from "~~/server/db/queries/losses";
import { writeToRun } from "~~/server/db/queries/ownership";

// Takes one Loss back (#619): only the toast's Undo after a recorded Loss asks for it.
// Refused while the Winnie doesn't track Losses or the Challenge is Won, and at the bound (`lossRefusal`).
export default defineAuthenticatedEventHandler(async (event) => {
  const { id: challengeId } = routeParams(event, idParamSchema);

  // Another Owner's Challenge is refused, and so is one of a Given up Winnie, which stands still (spec #165)
  const updatedChallenge = await writeToRun({ challengeId }, event.context.user.id, tx => stepLosses(tx, challengeId, -1));
  if (!updatedChallenge)
    throw apiError("challenge-not-updated");

  return updatedChallenge;
});
