import { mergeWinConditions } from "../../../../../db/queries/admin-catalog";

// An Admin's merge of a Win Condition into another of its Game, the one kept (spec #654 story 35, #707), as a Game's:
// its Challenges, keys, Time checks and counted times move there, and it is gone. Into itself, into another Game's, and
// with "no Win Condition" are refused. No Challenge's text changes, and there is no undo.
export default defineAdminEventHandler(async (event) => {
  const { id } = routeParams(event, idParamSchema);
  const body = await readValidatedBody(event, catalogMergeBodySchema.safeParse);
  if (!body.success)
    throwValidationError(body.error);

  const merged = await mergeWinConditions(id, body.data.into);
  if ("refused" in merged)
    throw apiError(merged.refused, merged.values);

  logAdminWrite({
    adminId: event.context.user.id,
    action: "winCondition.merge",
    targetId: id,
    intoId: merged.id,
  });
  return merged;
});
