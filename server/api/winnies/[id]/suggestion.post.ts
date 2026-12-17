import { winnieBelongsTo } from "~~/server/db/queries/ownership";
import { suggestFromPool } from "~~/server/db/queries/surprise";

// A Suggestion for the Owner's Winnie (spec #849 stories 33–41, #860): the chosen Genres and the Variant shown last in,
// one Challenge or none out. No Quota: taking it is the add-Challenge endpoint's. Never a time, a count of Owners or
// who played what.
export default defineAuthenticatedEventHandler(async (event) => {
  const { id: winnieId } = routeParams(event, idParamSchema);
  const body = await readValidatedBody(event, suggestionBodySchema.safeParse);
  if (!body.success)
    throwValidationError(body.error);

  if (!await winnieBelongsTo(winnieId, event.context.user.id))
    throw apiError("not-your-winnie");
  await genreListNaming(body.data.genres);
  return suggestFromPool({ winnieId, ...body.data });
});
