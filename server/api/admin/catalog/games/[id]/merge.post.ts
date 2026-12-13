import { mergeGames } from "../../../../../db/queries/admin-catalog";

// An Admin's merge of a Game into another, the one kept (spec #654 stories 23 to 27 and 36, #707): its Challenges, keys,
// Time checks and counted times move there, its Win Conditions that read as one of the kept Game's join that one, and
// it is gone. The kept Game keeps its name, Review and Expected times. No Challenge's text changes, and there is no undo.
export default defineAdminEventHandler(async (event) => {
  const { id } = routeParams(event, idParamSchema);
  const body = await readValidatedBody(event, catalogMergeBodySchema.safeParse);
  if (!body.success)
    throwValidationError(body.error);

  const merged = await mergeGames(id, body.data.into);
  if (!merged)
    throw apiError("game-not-found");
  if (merged === "itself")
    throw apiError("merge-into-itself");

  logAdminWrite({
    adminId: event.context.user.id,
    action: "game.merge",
    targetId: id,
    intoId: merged.id,
  });
  return merged;
});
