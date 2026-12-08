import { updateWinnie } from "../../../db/queries/winnie";

// The admin rename (#585): any Owner's Winnie, under the Owner's rule for a name. No ownership check and no Quota.
export default defineAdminEventHandler(async (event) => {
  const { id } = routeParams(event, idParamSchema);

  const body = await readValidatedBody(event, adminRenameSchema.safeParse);
  if (!body.success)
    throwValidationError(body.error);

  const renamed = await updateWinnie(id, { name: body.data.name });
  logAdminWrite({ adminId: event.context.user.id, action: "winnie.rename", targetId: id });
  return renamed;
});
