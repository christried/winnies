import { mayChangeAccount } from "~~/shared/utils/admin";
import { setOwnerRole } from "../../../db/queries/admin";

// The admin panel's role write (#586): an Admin makes another Owner an Admin or takes the role away, never their own.
export default defineAdminEventHandler(async (event) => {
  const { id: ownerId } = routeParams(event, idParamSchema);
  const body = await readValidatedBody(event, roleBodySchema.safeParse);
  if (!body.success)
    throwValidationError(body.error);

  const adminId = event.context.user.id;
  if (!mayChangeAccount(adminId, ownerId))
    throw apiError("own-account");

  const updated = await setOwnerRole(ownerId, body.data.role);
  logAdminWrite({ adminId, action: `owner.role.${updated.role}`, targetId: updated.id });
  return updated;
});
