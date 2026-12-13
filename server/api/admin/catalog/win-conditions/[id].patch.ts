import { setWinConditionReview } from "../../../../db/queries/admin-catalog";

// An Admin's Review of a Win Condition (spec #654, #703): Approved, which approves its Game too, Rejected, or back to
// Unreviewed. A Rejected Win Condition is no longer suggested; no Challenge changes.
export default defineAdminEventHandler(async (event) => {
  const { id } = routeParams(event, idParamSchema);
  const body = await readValidatedBody(event, reviewBodySchema.safeParse);
  if (!body.success)
    throwValidationError(body.error);

  const updated = await setWinConditionReview(id, body.data.review);
  if (!updated)
    throw apiError("win-condition-not-found");

  logAdminWrite({ adminId: event.context.user.id, action: `winCondition.review.${updated.review}`, targetId: id });
  return updated;
});
