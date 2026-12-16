import { INVALID_BAD_REQUEST } from "~~/shared/utils/api-error";
import { suggestWinConditions } from "../../db/queries/catalog";

// Variant suggestions (spec #213, #680) for the add row's and the edit card's Variant field, once its game
// matches a Game: Variants only, and no Quota.
export default defineAuthenticatedEventHandler(async (event) => {
  const query = winConditionSuggestionsQuerySchema.safeParse(getQuery(event));
  if (!query.success)
    throwValidationError(query.error, INVALID_BAD_REQUEST);

  return suggestWinConditions(query.data.game, query.data.text ?? "");
});
