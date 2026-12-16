import type { AdminPageSize, AdminPaging } from "../../shared/utils/admin-pages";
import { DEFAULT_ADMIN_PAGE_SIZE, isAdminPageSize } from "../../shared/utils/admin-pages";
import { PAGE_KEY, readPage } from "./pages";

// The address of one of the admin panel's lists in pages (spec #808 story 4, #832): the page and its size live in the
// query, `?page=2&size=25`, beside what the list is searched, filtered and sorted by, so a reload or Back keeps the
// Admin's place. The first page and the size of 10 are left out. A change of anything but the page goes back to page 1.

/** Where one of the lists stands, for its page controls. */
export interface AdminPagesState {
  /** The page shown, the first being 1. */
  page: number;
  /** How many pages the list has. */
  pageCount: number;
  /** How many rows a page shows. */
  size: AdminPageSize;
  /** How many rows the whole list has, after its search and filters. */
  total: number;
}

/** The address's key of the page size. */
export const SIZE_KEY = "size";

/** A value of the address's query as the router hands it. */
type QueryValue = string | null | (string | null)[] | undefined;

/**
 * The one text the address gives under a key.
 * @param value what the router hands under the key
 * @returns the text, or undefined when there is none or more than one
 */
export function readQueryText(value: QueryValue): string | undefined {
  const values = typeof value === "string"
    ? [value]
    : (value ?? []);
  return values.length === 1 && typeof values[0] === "string"
    ? values[0]
    : undefined;
}

/**
 * The page size the address names: 10, 25 or 50; anything else is 10.
 * @param value the query's value under `size`
 * @returns the rows a page shows
 */
export function readPageSize(value: QueryValue): AdminPageSize {
  const size = Number(readQueryText(value));
  return isAdminPageSize(size)
    ? size
    : DEFAULT_ADMIN_PAGE_SIZE;
}

/**
 * The page and its size the address names.
 * @param query the address's query
 * @returns the page, the first being 1, and its size
 */
export function readAdminPaging(query: Record<string, QueryValue>): AdminPaging {
  return {
    page: readPage(query[PAGE_KEY]),
    size: readPageSize(query[SIZE_KEY]),
  };
}

/**
 * The address's query for another page or size: the rest of the query as it was, the first page and the size of 10 left
 * out.
 * @param query the address's query now
 * @param paging the page and size to write
 * @param paging.page the page asked for, the first being 1
 * @param paging.size how many rows a page shows
 * @returns the new query
 */
export function adminPagingQuery(query: Record<string, QueryValue>, { page, size }: AdminPaging): Record<string, QueryValue> {
  const { [PAGE_KEY]: _page, [SIZE_KEY]: _size, ...rest } = query;
  return {
    ...rest,
    ...(page === 1
      ? {}
      : {
          [PAGE_KEY]: String(page),
        }),
    ...(size === DEFAULT_ADMIN_PAGE_SIZE
      ? {}
      : {
          [SIZE_KEY]: String(size),
        }),
  };
}

/**
 * The address's query for a change of what the list shows, such as its search or a filter: those keys written, one
 * without a value left out, the size kept, and back to page 1.
 * @param query the address's query now
 * @param changes each key's new text, undefined to leave it out
 * @returns the new query
 */
export function adminViewQuery(query: Record<string, QueryValue>, changes: Record<string, string | undefined>): Record<string, QueryValue> {
  const { [PAGE_KEY]: _page, ...rest } = query;
  const next: Record<string, QueryValue> = { ...rest };
  for (const [key, value] of Object.entries(changes)) {
    if (value === undefined)
      delete next[key];
    else
      next[key] = value;
  }
  return next;
}
