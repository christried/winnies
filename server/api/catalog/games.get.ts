import { INVALID_BAD_REQUEST } from "~~/shared/utils/api-error";
import { suggestGames } from "../../db/queries/catalog";

// Game suggestions (spec #213, #679) for the add row's and the edit card's game field: names only, and no Quota.
export default defineAuthenticatedEventHandler(async (event) => {
  const query = gameSuggestionsQuerySchema.safeParse(getQuery(event));
  if (!query.success)
    throwValidationError(query.error, INVALID_BAD_REQUEST);

  return suggestGames(query.data.text);
});
