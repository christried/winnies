import { deleteChallenge } from "../../../db/queries/challenge";

// The admin delete of a Challenge (#585): any Owner's. Deleting the last Open one completes the Winnie, as the Owner's
// delete does.
export default defineAdminEventHandler(async (event) => {
  const { id } = routeParams(event, idParamSchema);

  const deleted = await deleteChallenge(id);
  if (!deleted)
    throw apiError("challenge-not-found");

  logAdminWrite({ adminId: event.context.user.id, action: "challenge.delete", targetId: id });
  return deleted;
});
