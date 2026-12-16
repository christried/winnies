import { INVALID_BAD_REQUEST } from "~~/shared/utils/api-error";
import { findAdminWinnies } from "../../db/queries/admin";

// The admin panel's list (#584): every Winnie of every Owner, a page at a time (#832), searched, filtered by Winnie state
// and Game Mode, and in one of the Profile's sorts, the newest created first when none is asked for (#833).
export default defineAdminEventHandler(async (event) => {
  const query = adminWinniesQuerySchema.safeParse(getQuery(event));
  if (!query.success)
    throwValidationError(query.error, INVALID_BAD_REQUEST);

  return findAdminWinnies(query.data);
});
