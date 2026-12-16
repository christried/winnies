import { giveTimeCheck } from "../../../../db/queries/time-checks";

// An Admin's Time check of a Won Challenge (spec #654, #705): Counts or Doesn't count, for the time and the Variant
// the Admin saw, Counts with the time and Units the Admin corrected in its row (#839). A Challenge that no longer waits
// with the time and Variant seen is a conflict, and the list is read again. Units other than 1 for a Challenge without
// a Counter are refused as the schema refuses them: it is one Unit (ADR 0016).
export default defineAdminEventHandler(async (event) => {
  const { id } = routeParams(event, idParamSchema);
  const body = await readValidatedBody(event, timeCheckBodySchema.safeParse);
  if (!body.success)
    throwValidationError(body.error);

  const given = await giveTimeCheck(id, body.data);
  if (!given)
    throw apiError("time-check-changed");
  if (given === "units-without-counter")
    throw fieldError("units", "invalid");

  logAdminWrite({ adminId: event.context.user.id, action: `timeCheck.${given.result}`, targetId: id });
  return given;
});
