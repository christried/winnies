import { writeToRun } from "~~/server/db/queries/ownership";
import { reorderChallenges } from "~~/server/db/queries/reorder";

export default defineAuthenticatedEventHandler(async (event) => {
  const { id: winnieId } = routeParams(event, idParamSchema);

  const requestBody = await readValidatedBody(event, reorderSchema.safeParse);
  if (!requestBody.success)
    throwValidationError(requestBody.error);

  const challengeIds = requestBody.data.ids;

  // Another Owner's Winnie is refused, and so is a Given up one, which stands still (spec #165)
  return writeToRun({ winnieId }, event.context.user.id, tx => reorderChallenges(tx, winnieId, challengeIds));
});
