import { duplicateChallenge } from "~~/server/db/queries/challenge";
import { challengeBelongsTo } from "~~/server/db/queries/ownership";

export default defineAuthenticatedEventHandler(async (event) => {
  const { id: challengeId } = routeParams(event, idParamSchema);
  const ownerId = event.context.user.id;

  const ownsChallenge = await challengeBelongsTo(challengeId, ownerId);

  if (!ownsChallenge) {
    throw apiError("not-your-challenge");
  }

  return duplicateChallenge(ownerId, challengeId);
});
