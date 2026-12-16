import { rerollFromPool } from "../../db/queries/surprise";

// Rerolls one Challenge of a Surprise (spec #655, #713): the draw's hours and Genres, the list and the one to replace
// in, one new Challenge or none out. No Quota, and never a time, a count of Owners or who played what.
export default defineAuthenticatedEventHandler(async (event) => {
  const body = await readValidatedBody(event, surpriseRerollBodySchema.safeParse);
  if (!body.success)
    throwValidationError(body.error);

  await genreListNaming(body.data.genres);
  return rerollFromPool(body.data);
});
