// A list in pages (#824, spec #806 stories 23 to 28): the Profile's Winnies, and the admin panel's lists after it
// (#832). Pages count from 1, rows from 0; the page lives in the address, `?page=…`, and the first page is left out.

/** The address's key of the page. */
export const PAGE_KEY = "page";

/** A place in the page controls: a page's number, or a gap for the pages left out. */
export type PageNumber = number | "gap";

/** How many places the page controls show at most, so their width stays the same from page to page. */
const PLACES = 7;

/**
 * How many pages a list takes: one at least, also when it is empty.
 * @param total how many rows the list has
 * @param size how many rows a page shows
 * @returns the number of pages
 */
export function listPageCount(total: number, size: number): number {
  return Math.max(1, Math.ceil(total / size));
}

/**
 * The page a row is on.
 * @param index the row's place in the list, the first being 0
 * @param size how many rows a page shows
 * @returns its page, the first being 1
 */
export function pageHolding(index: number, size: number): number {
  return Math.floor(index / size) + 1;
}

/**
 * A page asked for, kept inside the pages the list has.
 * @param page the page asked for
 * @param count how many pages the list has
 * @returns the page between 1 and `count`
 */
export function clampPage(page: number, count: number): number {
  return Math.min(Math.max(1, page), count);
}

/**
 * The rows of one page. A page past the end shows the last one, so an address from a longer list still shows rows.
 * @param rows the whole list, in the order it shows; not changed
 * @param page the page, the first being 1
 * @param size how many rows a page shows
 * @returns that page's rows
 */
export function pageSlice<T>(rows: readonly T[], page: number, size: number): T[] {
  const shown = clampPage(page, listPageCount(rows.length, size));
  return rows.slice((shown - 1) * size, shown * size);
}

/**
 * The places of the page controls: every page up to seven; past seven, seven places, the first and the last page, the
 * current one with its neighbours, and a gap for each run of pages left out.
 * @param page the current page
 * @param count how many pages there are
 * @returns the places, in order
 */
export function pageNumbers(page: number, count: number): PageNumber[] {
  if (count <= PLACES)
    return Array.from({ length: count }, (_, i) => i + 1);
  const run = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
  if (page <= 4) {
    return [
      ...run(1, 5),
      "gap",
      count,
    ];
  }
  if (page >= count - 3) {
    return [
      1,
      "gap",
      ...run(count - 4, count),
    ];
  }
  return [
    1,
    "gap",
    page - 1,
    page,
    page + 1,
    "gap",
    count,
  ];
}

/** A value of the address's query as the router hands it. */
type QueryValue = string | null | (string | null)[] | undefined;

/**
 * The page the address names: a whole number from 1 up, given once; anything else is the first page.
 * @param value the query's value under `page`
 * @returns the page it names, the first being 1
 */
export function readPage(value: QueryValue): number {
  const values = typeof value === "string"
    ? [value]
    : (value ?? []);
  if (values.length !== 1 || typeof values[0] !== "string" || !/^[1-9]\d*$/.test(values[0]))
    return 1;
  return Number(values[0]);
}
