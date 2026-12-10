import { writeToRun } from "~~/server/db/queries/ownership";
import { removePlayer } from "~~/server/db/queries/players";

// Removes a Player from the Winnie at once (spec #481), as adding one is guarded. Answers the team.
export default defineAuthenticatedEventHandler(async (event) => {
  const { id: winnieId, player: playerId } = routeParams(event, playerParamSchema);

  return writeToRun({ winnieId }, event.context.user.id, tx => removePlayer(tx, winnieId, playerId));
});
