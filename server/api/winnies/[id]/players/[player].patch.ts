import { writeToRun } from "~~/server/db/queries/ownership";
import { renamePlayer } from "~~/server/db/queries/players";
import { playerBodySchema } from "~~/shared/schemas/player";

// Renames a Player of the Winnie (spec #481), as adding one is guarded. Answers the team.
export default defineAuthenticatedEventHandler(async (event) => {
  const { id: winnieId, player: playerId } = routeParams(event, playerParamSchema);

  const body = await readValidatedBody(event, playerBodySchema.safeParse);
  if (!body.success)
    throwValidationError(body.error);

  return writeToRun({ winnieId }, event.context.user.id, tx => renamePlayer(tx, winnieId, playerId, body.data.name));
});
