import { setExpectedTime } from "../../../../../db/queries/admin-catalog";

// An Admin's Expected time of a Win Condition, or its removal with null (spec #654, #706): whole minutes from 1 minute to
// 999 hours, in seconds. It is the Expected time whatever is counted later; without it the median of the counted times is.
export default defineAdminEventHandler(async (event) => {
  const { id } = routeParams(event, idParamSchema);
  const body = await readValidatedBody(event, expectedTimeBodySchema.safeParse);
  if (!body.success)
    throwValidationError(body.error);

  const set = await setExpectedTime(id, body.data.seconds);
  if (!set)
    throw apiError("win-condition-not-found");

  logAdminWrite({
    adminId: event.context.user.id,
    action: body.data.seconds === null
      ? "winCondition.expectedTime.remove"
      : "winCondition.expectedTime.set",
    targetId: id,
  });
  return set;
});
