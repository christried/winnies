import { refuseLockedOrder } from "~~/server/db/queries/in-order";
import { writeToRun } from "~~/server/db/queries/ownership";
import { reorderChallenges } from "~~/server/db/queries/reorder";

export default defineAuthenticatedEventHandler(async (event) => {
  const { id: winnieId } = routeParams(event, idParamSchema);

  const requestBody = await readValidatedBody(event, reorderSchema.safeParse);
  if (!requestBody.success)
    throwValidationError(requestBody.error);

  const challengeIds = requestBody.data.ids;

  // Another Owner's Winnie is refused, and so is a Given up one, which stands still (spec #165); In order, so is one whose
  // Run has been played, until the Reset (#739)
  return writeToRun({ winnieId }, event.context.user.id, async (tx) => {
    await refuseLockedOrder(tx, winnieId);
    return reorderChallenges(tx, winnieId, challengeIds);
  });
});
