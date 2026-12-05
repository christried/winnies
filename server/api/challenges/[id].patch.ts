import { updateChallenge } from "~~/server/db/queries/challenge";
import { unwinChallenge, winChallenge } from "~~/server/db/queries/completion";
import { challengeBelongsTo } from "~~/server/db/queries/ownership";

export default defineAuthenticatedEventHandler(async (event) => {
  const { id } = routeParams(event, idParamSchema);

  const result = await readValidatedBody(event, updateChallengeSchema.safeParse);
  if (!result.success)
    throwValidationError(result.error);

  const owned = await challengeBelongsTo(id, event.context.user.id);
  if (!owned)
    throw apiError("not-your-challenge");

  // Winning may complete the whole Winnie as well, also a win an edit makes by lowering the Target
  const updatedChallenge = result.data.status === "won"
    ? await winChallenge(id)
    : result.data.status
      ? await unwinChallenge(id)
      : await updateChallenge(id, result.data);

  if (!updatedChallenge)
    throw apiError("challenge-not-updated");

  return updatedChallenge;
});
