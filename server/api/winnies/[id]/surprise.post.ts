import { writeToRun } from "~~/server/db/queries/ownership";
import { fillWinnie } from "~~/server/db/queries/winnie";

// A Surprise into an empty Winnie (spec #849 stories 30–32, #859): the hours it was drawn for, its list in order and
// each one's Target, as Create Winnie sends them. Another Owner's Winnie and a Given up one are refused as any write to
// the run; one that has a Challenge with `winnie-not-empty`. Answers the Owner's read of the filled Winnie.
export default defineAuthenticatedEventHandler(async (event) => {
  const { id: winnieId } = routeParams(event, idParamSchema);
  const ownerId = event.context.user.id;

  const body = await readValidatedBody(event, surpriseCreateSchema.safeParse);
  if (!body.success)
    throwValidationError(body.error);

  return writeToRun({ winnieId }, ownerId, tx => fillWinnie(tx, ownerId, winnieId, body.data));
});
