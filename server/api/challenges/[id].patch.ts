import { updateChallenge } from "~~/server/db/queries/challenge";
import { unwinChallenge, winChallenge } from "~~/server/db/queries/completion";
import { challengeBelongsTo, challengeIsGivenUp } from "~~/server/db/queries/ownership";
import { discordEventsOf, postToDiscordAfter } from "~~/server/utils/discord-notifications";

export default defineAuthenticatedEventHandler(async (event) => {
  const { id } = routeParams(event, idParamSchema);

  const result = await readValidatedBody(event, updateChallengeSchema.safeParse);
  if (!result.success)
    throwValidationError(result.error);

  const owned = await challengeBelongsTo(id, event.context.user.id);
  if (!owned)
    throw apiError("not-your-challenge");

  // A Given up Winnie stands still (spec #165)
  if (await challengeIsGivenUp(id))
    throw apiError("winnie-given-up");

  // Winning may complete the whole Winnie as well, also a win an edit makes by lowering the Target
  const updatedChallenge = result.data.status === "won"
    ? await winChallenge(id)
    : result.data.status
      ? await unwinChallenge(id)
      : await updateChallenge(id, result.data);

  if (!updatedChallenge)
    throw apiError("challenge-not-updated");

  // The write has committed: a new Won and a first Complete post to Discord after the answer (#624)
  const { answer, events } = discordEventsOf(updatedChallenge);
  postToDiscordAfter(event, updatedChallenge.winnieId, events);

  return answer;
});
