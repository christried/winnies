import { findAdminGame } from "../../../../db/queries/admin-catalog";

// A Game's page in the admin panel (spec #654, #703): its name, Review and spellings, and its Win Conditions with theirs.
export default defineAdminEventHandler(async (event) => {
  const { id } = routeParams(event, idParamSchema);

  const found = await findAdminGame(id);
  if (!found)
    throw apiError("game-not-found");
  return found;
});
