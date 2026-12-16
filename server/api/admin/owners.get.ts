import { INVALID_BAD_REQUEST } from "~~/shared/utils/api-error";
import { findAdminOwners } from "../../db/queries/admin";

// The admin panel's Owners (#586): every Owner, with their email, join date, number of Winnies and role, the newest
// first, a page at a time (#832), searched by Display name or email (#833).
export default defineAdminEventHandler(async (event) => {
  const query = adminOwnersQuerySchema.safeParse(getQuery(event));
  if (!query.success)
    throwValidationError(query.error, INVALID_BAD_REQUEST);

  return findAdminOwners(query.data);
});
