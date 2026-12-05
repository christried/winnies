import { winnieBelongsTo } from "~~/server/db/queries/ownership";
import { reorderChallenges } from "~~/server/db/queries/reorder";

export default defineAuthenticatedEventHandler(async (event) => {
  const { id: winnieId } = routeParams(event, idParamSchema);

  const requestBody = await readValidatedBody(event, reorderSchema.safeParse);
  if (!requestBody.success)
    throwValidationError(requestBody.error);

  const ownsWinnie = await winnieBelongsTo(winnieId, event.context.user.id);
  if (!ownsWinnie)
    throw apiError("not-your-winnie");

  const challengeIds = requestBody.data.ids;

  return reorderChallenges(winnieId, challengeIds);
});
