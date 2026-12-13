import { fixGameName } from "../../../../../db/queries/admin-catalog";

// An Admin's fix of a Game's name, or its clearing with null (spec #654, #704): the name holds against the majority's,
// and its spelling typed later leads to the Game; one that leads to another Game is refused, to merge instead.
export default defineAdminEventHandler(async (event) => {
  const { id } = routeParams(event, idParamSchema);
  const body = await readValidatedBody(event, catalogNameBodySchema.safeParse);
  if (!body.success)
    throwValidationError(body.error);

  const fixed = await fixGameName(id, body.data.name);
  if (!fixed)
    throw apiError("game-not-found");
  if ("taken" in fixed)
    throw apiError("game-name-taken", { name: fixed.taken });

  logAdminWrite({
    adminId: event.context.user.id,
    action: fixed.nameFixed ? "game.name.fix" : "game.name.clear",
    targetId: id,
  });
  return fixed;
});
