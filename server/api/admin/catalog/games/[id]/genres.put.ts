import { setGameGenres } from "../../../../../db/queries/admin-catalog";

// An Admin's Genres of a Game, or handing it back to Winnies with null (spec #655 stories 8 to 11, #711): one to three
// keys of Winnies' own list, each once, set by an Admin from then on and never overwritten by a sorting; handed back, the
// Game has none and nobody set them, and the next sorting takes it.
export default defineAdminEventHandler(async (event) => {
  const { id } = routeParams(event, idParamSchema);
  const body = await readValidatedBody(event, genresBodySchema.safeParse);
  if (!body.success)
    throwValidationError(body.error);

  const set = await setGameGenres(id, body.data.genres);
  if (!set)
    throw apiError("game-not-found");

  logAdminWrite({
    adminId: event.context.user.id,
    action: body.data.genres === null
      ? "game.genres.handBack"
      : "game.genres.set",
    targetId: id,
  });
  return set;
});
