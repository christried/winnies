import { INVALID_BAD_REQUEST } from "~~/shared/utils/api-error";
import { countCatalogWaiting } from "../../../db/queries/admin-catalog";

// What waits in the Catalog (spec #654, #702), for the count on the admin panel's nav and on the Catalog's lists: of the
// whole Catalog, or of one Game alone.
export default defineAdminEventHandler((event) => {
  const query = adminCatalogCountsQuerySchema.safeParse(getQuery(event));
  if (!query.success)
    throwValidationError(query.error, INVALID_BAD_REQUEST);

  return countCatalogWaiting(query.data.game);
});
