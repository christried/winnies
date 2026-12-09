import { duplicateChallenge } from "~~/server/db/queries/challenge";
import { writeToRun } from "~~/server/db/queries/ownership";

export default defineAuthenticatedEventHandler(async (event) => {
  const { id: challengeId } = routeParams(event, idParamSchema);
  const ownerId = event.context.user.id;

  // Another Owner's Challenge is refused, and so is one of a Given up Winnie, which stands still (spec #165)
  return writeToRun({ challengeId }, ownerId, tx => duplicateChallenge(tx, ownerId, challengeId));
});
