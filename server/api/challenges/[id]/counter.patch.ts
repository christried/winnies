import { adjustChallengeCount, setChallengeCounter, setChallengeTarget } from "~~/server/db/queries/challenge";
import { challengeBelongsTo, challengeIsGivenUp } from "~~/server/db/queries/ownership";
import { discordEventsOf, postToDiscordAfter } from "~~/server/utils/discord-notifications";

export default defineAuthenticatedEventHandler(async (event) => {
  const { id: challengeId } = routeParams(event, idParamSchema);

  const requestBody = await readValidatedBody(event, counterSchema.safeParse);
  if (!requestBody.success)
    throwValidationError(requestBody.error);

  const ownsChallenge = await challengeBelongsTo(challengeId, event.context.user.id);
  if (!ownsChallenge)
    throw apiError("not-your-challenge");

  // A Given up Winnie stands still (spec #165)
  if (await challengeIsGivenUp(challengeId))
    throw apiError("winnie-given-up");

  // Reaching the Target wins the Challenge (and maybe the Winnie) in the same write
  const updatedChallenge = requestBody.data.op === "step"
    ? await adjustChallengeCount(challengeId, requestBody.data.delta)
    : requestBody.data.op === "set"
      ? await setChallengeCounter(challengeId, requestBody.data.count)
      : await setChallengeTarget(challengeId, requestBody.data.target ?? 0);

  if (!updatedChallenge)
    throw apiError("challenge-not-updated");

  // The write has committed: a Counter reaching its Target posts its Won to Discord after the answer (#624)
  const { answer, events } = discordEventsOf(updatedChallenge);
  postToDiscordAfter(event, updatedChallenge.winnieId, events);

  return answer;
});
