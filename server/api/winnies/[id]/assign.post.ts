import { writeToRun } from "~~/server/db/queries/ownership";
import { assign } from "~~/server/db/queries/players";
import { assignBodySchema } from "~~/shared/schemas/player";

// Puts a Player on a Challenge or back on the Bench (#683, spec #481), as the Bench's other writes are guarded: the
// Owner's alone, and not while the Winnie is Given up. Answers the Winnie's assignments.
export default defineAuthenticatedEventHandler(async (event) => {
  const { id: winnieId } = routeParams(event, idParamSchema);

  const body = await readValidatedBody(event, assignBodySchema.safeParse);
  if (!body.success)
    throwValidationError(body.error);

  const assignments = await writeToRun({ winnieId }, event.context.user.id, tx => assign(tx, winnieId, body.data));
  return { assignments };
});
