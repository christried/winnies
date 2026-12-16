import { drawFromPool } from "../../db/queries/surprise";

// Draws a Surprise (spec #655, #713) for a signed-in Owner's Create Winnie: the hours and the chosen Genres in, the
// drawn Challenges and whether they fall short out. No Quota: trying is free. Never a time, a count of Owners or who
// played what.
export default defineAuthenticatedEventHandler(async (event) => {
  const body = await readValidatedBody(event, surpriseDrawBodySchema.safeParse);
  if (!body.success)
    throwValidationError(body.error);

  const list = await genreListNaming(body.data.genres);
  return drawFromPool(body.data.hours, body.data.genres, list);
});
