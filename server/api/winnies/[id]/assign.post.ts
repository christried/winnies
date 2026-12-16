import { writeToRun } from "~~/server/db/queries/ownership";
import { assign } from "~~/server/db/queries/players";
import { assignBodySchema } from "~~/shared/schemas/player";

// Puts a Player or All on a Challenge, takes them off one, or puts them back on the Bench (#683, #684, spec #481), as the
// Bench's other writes are guarded: the Owner's alone, and not while the Winnie is Given up. Answers who plays what:
// the Winnie's assignments and the Challenges that have All.
export default defineAuthenticatedEventHandler(async (event) => {
  const { id: winnieId } = routeParams(event, idParamSchema);

  const body = await readValidatedBody(event, assignBodySchema.safeParse);
  if (!body.success)
    throwValidationError(body.error);

  return writeToRun({ winnieId }, event.context.user.id, tx => assign(tx, winnieId, body.data));
});
