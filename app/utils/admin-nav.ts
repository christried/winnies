import type { MessageKey } from "./translate";

// The admin panel's pages and the navigation between them (#586). A page of the panel that is not in the list (a
// single Winnie, #585) belongs to the list it is opened from.

/** A page the admin panel's nav leads to. */
export type AdminPage = "winnies" | "owners";

/** The nav's links, in their order: the list of Winnies, then the list of Owners. */
export const ADMIN_PAGES: readonly { page: AdminPage; to: string; label: MessageKey }[] = [
  { page: "winnies", to: "/admin", label: "admin.nav.winnies" },
  { page: "owners", to: "/admin/owners", label: "admin.nav.owners" },
];

/**
 * The page of the nav an address belongs to, for the nav to mark it as the current one.
 * @param path the address, without a query
 * @returns the page, or null for an address that is none of the panel's
 */
export function adminPageOf(path: string): AdminPage | null {
  if (/^\/admin\/owners\/?$/.test(path))
    return "owners";
  if (/^\/admin(?:\/winnies\/[^/]+)?\/?$/.test(path))
    return "winnies";
  return null;
}
