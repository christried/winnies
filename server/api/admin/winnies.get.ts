import { INVALID_BAD_REQUEST } from "~~/shared/utils/api-error";
import { findAdminWinnies } from "../../db/queries/admin";

// The admin panel's list (#584): every Winnie of every Owner, the newest first, a page at a time (#832).
export default defineAdminEventHandler(async (event) => {
  const query = adminPageQuerySchema.safeParse(getQuery(event));
  if (!query.success)
    throwValidationError(query.error, INVALID_BAD_REQUEST);

  return findAdminWinnies(query.data);
});
