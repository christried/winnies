import { setCountable } from "../../../../../db/queries/admin-catalog";

// An Admin's Countable choice of a Variant, or its clearing with null (ADR 0016, #838): a Countable Variant's Expected
// time is for one Unit of a Counter. Without a choice, it is Countable when any of its counted times that count came from
// a Challenge with a Counter.
export default defineAdminEventHandler(async (event) => {
  const { id } = routeParams(event, idParamSchema);
  const body = await readValidatedBody(event, countableBodySchema.safeParse);
  if (!body.success)
    throwValidationError(body.error);

  const set = await setCountable(id, body.data.countable);
  if (!set)
    throw apiError("win-condition-not-found");

  logAdminWrite({
    adminId: event.context.user.id,
    action: body.data.countable === null
      ? "winCondition.countable.clear"
      : `winCondition.countable.${body.data.countable}`,
    targetId: id,
  });
  return set;
});
