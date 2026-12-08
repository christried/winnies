import { mayChangeAccount } from "~~/shared/utils/admin";
import { deleteOwner } from "../../../db/queries/admin";

// The admin panel's delete of an Owner (#586): their Winnies and Challenges go with them, by the cascading foreign
// keys. Never the acting Admin's own account.
export default defineAdminEventHandler(async (event) => {
  const { id: ownerId } = routeParams(event, idParamSchema);

  const adminId = event.context.user.id;
  if (!mayChangeAccount(adminId, ownerId))
    throw apiError("own-account");

  const deleted = await deleteOwner(ownerId);
  logAdminWrite({ adminId, action: "owner.delete", targetId: deleted.id });
  return deleted;
});
