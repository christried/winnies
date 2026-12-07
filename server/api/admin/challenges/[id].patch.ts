import { adminEditChallenge } from "../../../db/queries/admin";

// The admin edit of a Challenge (#585): any Owner's, its game, Win Condition, Note, Target and Won, under the Owner's
// rules for each and for the Counter, Won and Complete. No ownership check and no Quota.
export default defineAdminEventHandler(async (event) => {
  const { id } = routeParams(event, idParamSchema);

  const body = await readValidatedBody(event, adminChallengeEditSchema.safeParse);
  if (!body.success)
    throwValidationError(body.error);

  const edited = await adminEditChallenge(id, body.data);
  if (!edited)
    throw apiError("challenge-not-found");

  logAdminWrite({ adminId: event.context.user.id, action: "challenge.edit", targetId: id });
  return edited;
});
