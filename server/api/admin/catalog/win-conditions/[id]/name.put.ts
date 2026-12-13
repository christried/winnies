import { fixWinConditionName } from "../../../../../db/queries/admin-catalog";

// An Admin's fix of a Win Condition's name, or its clearing with null (spec #654, #704), as a Game's: its spelling typed
// later leads to it within its Game, and one that leads to another Win Condition of the Game is refused.
export default defineAdminEventHandler(async (event) => {
  const { id } = routeParams(event, idParamSchema);
  const body = await readValidatedBody(event, catalogNameBodySchema.safeParse);
  if (!body.success)
    throwValidationError(body.error);

  const fixed = await fixWinConditionName(id, body.data.name);
  if (!fixed)
    throw apiError("win-condition-not-found");
  if (fixed === "none")
    throw apiError("no-win-condition-name");
  if ("taken" in fixed)
    throw apiError("win-condition-name-taken", { name: fixed.taken });

  logAdminWrite({
    adminId: event.context.user.id,
    action: fixed.nameFixed ? "winCondition.name.fix" : "winCondition.name.clear",
    targetId: id,
  });
  return fixed;
});
