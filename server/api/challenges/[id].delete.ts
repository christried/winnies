import { deleteChallenge } from "~~/server/db/queries/challenge";
import { challengeBelongsTo, challengeIsGivenUp } from "~~/server/db/queries/ownership";
import { postToDiscordAfter } from "~~/server/utils/discord-notifications";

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

  const deleted = await deleteChallenge(challengeId);
  if (!deleted)
    return deleted;

  // The write has committed: deleting the last Open Challenge posts the first Complete to Discord after the answer (#624)
  const { winnieId, ...answer } = deleted;
  postToDiscordAfter(event, winnieId, { firstCompleted: deleted.firstCompletedNow });

  return answer;
});
