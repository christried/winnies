import { INVALID_BAD_REQUEST } from "~~/shared/utils/api-error";
import { findAdminGames } from "../../../db/queries/admin-catalog";

// The admin panel's list of Games (spec #654, #702): filtered by Review, Unreviewed at first, searched as the
// suggestions match, in relevance order, a page at a time (#832).
export default defineAdminEventHandler(async (event) => {
  const query = adminGamesQuerySchema.safeParse(getQuery(event));
  if (!query.success)
    throwValidationError(query.error, INVALID_BAD_REQUEST);

  return findAdminGames(query.data);
});
