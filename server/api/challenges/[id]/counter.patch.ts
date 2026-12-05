import { adjustChallengeCount, setChallengeCounter, setChallengeTarget } from "~~/server/db/queries/challenge";
import { winChallenge } from "~~/server/db/queries/completion";
import { challengeBelongsTo } from "~~/server/db/queries/ownership";

export default defineAuthenticatedEventHandler(async (event) => {
  const { id: challengeId } = routeParams(event, idParamSchema);

  const requestBody = await readValidatedBody(event, counterSchema.safeParse);
  if (!requestBody.success)
    throwValidationError(requestBody.error);

  const ownsChallenge = await challengeBelongsTo(challengeId, event.context.user.id);
  if (!ownsChallenge)
    throw apiError("not-your-challenge");

  let updatedChallenge = requestBody.data.op === "step"
    ? await adjustChallengeCount(challengeId, requestBody.data.delta)
    : requestBody.data.op === "set"
      ? await setChallengeCounter(challengeId, requestBody.data.count)
      : await setChallengeTarget(challengeId, requestBody.data.target ?? 0);

  if (!updatedChallenge)
    throw apiError("challenge-not-updated");

  // Reaching the target wins the challenge (and maybe the Winnie).
  if (updatedChallenge.status === "won")
    updatedChallenge = await winChallenge(challengeId) ?? updatedChallenge;

  return updatedChallenge;
});
