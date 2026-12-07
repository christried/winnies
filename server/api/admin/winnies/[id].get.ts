import { findAdminWinnie } from "../../../db/queries/admin";

// The admin panel's Winnie (#585): any Owner's, with its Challenges in the Owner's order.
export default defineAdminEventHandler(async (event) => {
  const { id } = routeParams(event, idParamSchema);

  const found = await findAdminWinnie(id);
  if (!found)
    throw apiError("winnie-not-found");

  return found;
});
