import { INVALID_BAD_REQUEST } from "~~/shared/utils/api-error";
import { findAdminOwners } from "../../db/queries/admin";

// The admin panel's Owners (#586): every Owner, with their email, join date, number of Winnies and role, the newest
// first, a page at a time (#832).
export default defineAdminEventHandler(async (event) => {
  const query = adminPageQuerySchema.safeParse(getQuery(event));
  if (!query.success)
    throwValidationError(query.error, INVALID_BAD_REQUEST);

  return findAdminOwners(query.data);
});
