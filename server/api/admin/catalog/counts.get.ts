import { countCatalogWaiting } from "../../../db/queries/admin-catalog";

// What waits in the Catalog (spec #654, #702), for the count on the admin panel's nav and on the Catalog's lists.
export default defineAdminEventHandler(() => countCatalogWaiting());
