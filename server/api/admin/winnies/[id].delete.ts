import { deleteWinnie } from "../../../db/queries/winnie";

// The admin delete of a Winnie (#585): any Owner's, with its Challenges. Its Share Link is Gone from then on.
export default defineAdminEventHandler(async (event) => {
  const { id } = routeParams(event, idParamSchema);

  const deleted = await deleteWinnie(id);
  if (!deleted)
    throw apiError("winnie-not-found");

  logAdminWrite({ adminId: event.context.user.id, action: "winnie.delete", targetId: id });
  return deleted;
});
