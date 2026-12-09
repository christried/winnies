import { createChallenge } from "~~/server/db/queries/challenge";
import { winnieBelongsTo, winnieIsGivenUp } from "~~/server/db/queries/ownership";
import { insertChallengeSchema } from "~~/server/db/schema";

export default defineAuthenticatedEventHandler(async (event) => {
  const { id: winnieId } = routeParams(event, idParamSchema);

  const requestBody = await readValidatedBody(event, insertChallengeSchema.safeParse);
  if (!requestBody.success)
    throwValidationError(requestBody.error);

  const ownsWinnie = await winnieBelongsTo(winnieId, event.context.user.id);
  if (!ownsWinnie)
    throw apiError("not-your-winnie");

  // A Given up Winnie stands still (spec #165)
  if (await winnieIsGivenUp(winnieId))
    throw apiError("winnie-given-up");

  return createChallenge(event.context.user.id, winnieId, requestBody.data);
});
