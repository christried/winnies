import { deleteChallengeIn } from "~~/server/db/queries/challenge";
import { writeToRun } from "~~/server/db/queries/ownership";
import { postToDiscordAfter } from "~~/server/utils/discord-notifications";

export default defineAuthenticatedEventHandler(async (event) => {
  const { id: challengeId } = routeParams(event, idParamSchema);

  // Another Owner's Challenge is refused, and so is one of a Given up Winnie, which stands still (spec #165)
  const deleted = await writeToRun({ challengeId }, event.context.user.id, tx => deleteChallengeIn(tx, challengeId));
  if (!deleted)
    return deleted;

  // The write has committed: deleting the last Open Challenge posts the first Complete to Discord after the answer (#624)
  const { winnieId, ...answer } = deleted;
  postToDiscordAfter(event, winnieId, { kind: "progress", firstCompleted: deleted.firstCompletedNow });

  return answer;
});
