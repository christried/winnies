import type { AdminCatalogCounts } from "#shared/utils/admin-catalog";

// What waits in the Catalog (spec #654, #702), read once for the admin layout's nav and the Catalog page's lists, and
// read again after every write of the Catalog that changes it (`refreshAdminCatalogCounts`).
const KEY = "admin-catalog-counts";

/**
 * The counts of what waits in the Catalog, shared by everything on the page that shows them. A failed read shows no
 * count.
 * @returns the fetch's state: `data` holds the counts once read
 */
export function useAdminCatalogCounts() {
  return useFetch<AdminCatalogCounts>("/api/admin/catalog/counts", { key: KEY });
}

/**
 * Reads the counts again, after a write that changed them.
 * @returns when they are read
 */
export function refreshAdminCatalogCounts(): Promise<void> {
  return refreshNuxtData(KEY);
}
