import { setGameGenres } from "../../../../../db/queries/genres";

// An Admin's Genres of a Game, or handing it back to Winnies with null (spec #655 stories 8 to 11, #711): one to three
// keys of Winnies' own list (ADR 0014), each once, set by an Admin from then on and never overwritten by a sorting;
// handed back, the Game has none and nobody set them, and the next sorting takes it. A key the list does not have, also
// one deleted while the request ran, is refused as its schema refuses a field, `invalid` on `genres`.
export default defineAdminEventHandler(async (event) => {
  const { id } = routeParams(event, idParamSchema);
  const body = await readValidatedBody(event, genresBodySchema.safeParse);
  if (!body.success)
    throwValidationError(body.error);

  const asked = body.data.genres;
  const set = await setGameGenres(id, asked);
  if (set === "unlisted")
    throw fieldError("genres", "invalid");
  if (!set)
    throw apiError("game-not-found");

  logAdminWrite({
    adminId: event.context.user.id,
    action: asked === null
      ? "game.genres.handBack"
      : "game.genres.set",
    targetId: id,
  });
  return set;
});
