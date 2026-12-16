// The admin panel's lists in pages (spec #808 stories 1 to 6, #832): the Games, the Time checks, the Winnies and the
// Owners. The client asks for a page and a size; the server answers that page's rows and how many the whole list has,
// after its search and filters, so they reach past the first page.

/** How many rows a page of an admin list can show. */
export const ADMIN_PAGE_SIZES = [10, 25, 50] as const;

/** One of `ADMIN_PAGE_SIZES`. */
export type AdminPageSize = typeof ADMIN_PAGE_SIZES[number];

/** The size a list shows at first. */
export const DEFAULT_ADMIN_PAGE_SIZE: AdminPageSize = 10;

/** How long a search of the Winnies or the Owners may be (#833): as long as an email may be. */
export const MAX_ADMIN_SEARCH_LENGTH = 254;

/** The page of an admin list asked for: its number, the first being 1, and its size. */
export interface AdminPaging {
  page: number;
  size: AdminPageSize;
}

/**
 * A page of one of the admin panel's lists: its rows, how many the whole list has, and the page they are. A page past
 * the end answers the last one, so an address from a longer list still shows rows.
 */
export interface AdminListPage<Row> {
  rows: Row[];
  total: number;
  /** The page answered, the first being 1. */
  page: number;
}

/**
 * Whether a number is one of the page sizes.
 * @param size the number
 * @returns true for 10, 25 or 50
 */
export function isAdminPageSize(size: number): size is AdminPageSize {
  return (ADMIN_PAGE_SIZES as readonly number[]).includes(size);
}

/**
 * Where a page of a list starts, kept inside the pages the list has: a page past the end is the last one, and an empty
 * list has one page.
 * @param total how many rows the list has
 * @param paging the page asked for, and its size
 * @param paging.page the page asked for, the first being 1
 * @param paging.size how many rows a page shows
 * @returns the page answered, and how many rows come before it
 */
export function adminPageWindow(total: number, { page, size }: AdminPaging): { page: number; offset: number } {
  const last = Math.max(1, Math.ceil(total / size));
  const shown = Math.min(Math.max(1, page), last);
  return { page: shown, offset: (shown - 1) * size };
}
