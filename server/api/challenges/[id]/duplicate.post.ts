import { duplicateChallenge } from "~~/server/db/queries/challenge";
import { challengeBelongsTo, challengeIsGivenUp } from "~~/server/db/queries/ownership";

export default defineAuthenticatedEventHandler(async (event) => {
  const { id: challengeId } = routeParams(event, idParamSchema);
  const ownerId = event.context.user.id;

  const ownsChallenge = await challengeBelongsTo(challengeId, ownerId);

  if (!ownsChallenge) {
    throw apiError("not-your-challenge");
  }

  // A Given up Winnie stands still (spec #165)
  if (await challengeIsGivenUp(challengeId))
    throw apiError("winnie-given-up");

  return duplicateChallenge(ownerId, challengeId);
});
