import { INVALID_BAD_REQUEST } from "~~/shared/utils/api-error";
import { findTimeChecks } from "../../../db/queries/time-checks";

// The Catalog's list of Time checks (spec #654, #705): every Won Challenge that waits for one, by its Game's relevance,
// then the one that waits longest, a page at a time (#832).
export default defineAdminEventHandler(async (event) => {
  const query = adminPageQuerySchema.safeParse(getQuery(event));
  if (!query.success)
    throwValidationError(query.error, INVALID_BAD_REQUEST);

  return findTimeChecks(query.data);
});
