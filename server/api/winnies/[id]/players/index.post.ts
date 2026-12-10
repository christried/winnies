import { writeToRun } from "~~/server/db/queries/ownership";
import { addPlayer } from "~~/server/db/queries/players";
import { playerBodySchema } from "~~/shared/schemas/player";

// Adds a Player to the Winnie's team (spec #481): the Owner's alone, and not while the Winnie is Given up, whose run
// stands still (spec #165). Answers the team.
export default defineAuthenticatedEventHandler(async (event) => {
  const { id: winnieId } = routeParams(event, idParamSchema);

  const body = await readValidatedBody(event, playerBodySchema.safeParse);
  if (!body.success)
    throwValidationError(body.error);

  return writeToRun({ winnieId }, event.context.user.id, tx => addPlayer(tx, winnieId, body.data.name));
});
