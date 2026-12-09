import { createChallenge } from "~~/server/db/queries/challenge";
import { writeToRun } from "~~/server/db/queries/ownership";
import { insertChallengeSchema } from "~~/server/db/schema";

export default defineAuthenticatedEventHandler(async (event) => {
  const { id: winnieId } = routeParams(event, idParamSchema);
  const ownerId = event.context.user.id;

  const requestBody = await readValidatedBody(event, insertChallengeSchema.safeParse);
  if (!requestBody.success)
    throwValidationError(requestBody.error);
  const values = requestBody.data;

  // Another Owner's Winnie is refused, and so is a Given up one, which stands still (spec #165)
  return writeToRun({ winnieId }, ownerId, tx => createChallenge(tx, ownerId, winnieId, values));
});
