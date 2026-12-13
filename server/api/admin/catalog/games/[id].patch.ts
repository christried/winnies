import { setGameReview } from "../../../../db/queries/admin-catalog";

// An Admin's Review of a Game (spec #654, #702): Approved, Rejected, or back to Unreviewed. A Rejected Game is no longer
// suggested; no Challenge changes.
export default defineAdminEventHandler(async (event) => {
  const { id } = routeParams(event, idParamSchema);
  const body = await readValidatedBody(event, reviewBodySchema.safeParse);
  if (!body.success)
    throwValidationError(body.error);

  const updated = await setGameReview(id, body.data.review);
  if (!updated)
    throw apiError("game-not-found");

  logAdminWrite({ adminId: event.context.user.id, action: `game.review.${updated.review}`, targetId: id });
  return updated;
});
