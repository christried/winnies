// A list in pages (#824, spec #806 stories 23 to 28): the Profile's Winnies, four rows of the grid's columns a page.
// The page controls (`UiPageControls`) draw the pages; this module counts them. Pages count from 1.

/** How many rows of a grid one page holds. */
export const LIST_PAGE_ROWS = 4;

/**
 * How many items one page of a grid holds: four rows of its columns.
 * @param columns the grid's column count as it lays out; none yet counts as one
 * @returns the page size: 12 at three columns, 8 at two, 4 at one
 */
export function listPageSize(columns: number): number {
  return LIST_PAGE_ROWS * Math.max(1, columns);
}

/**
 * The page an item stands on. A resize asks it for the first item shown, so the Owner stays where they were.
 * @param index the item's place in the whole list, from 0
 * @param size how many items a page holds
 * @returns its page, from 1
 */
export function listPageHolding(index: number, size: number): number {
  return Math.floor(Math.max(0, index) / size) + 1;
}

/**
 * How many pages a list fills; an empty list still has its one page.
 * @param total how many items
 * @param size how many items a page holds
 * @returns the page count, at least 1
 */
export function listPageCount(total: number, size: number): number {
  return Math.max(1, Math.ceil(total / size));
}

/** One place of the page numbers: a page, or a gap where pages are left out. */
export type ListPageNumber = number | "gap";

/** How many places the page numbers take at most. */
const NUMBER_PLACES = 7;

/**
 * The page numbers the controls show: every page up to seven; beyond, always seven places, the first and the last page
 * and the current one with its neighbours, a gap for the pages left out. Near an end the five pages there show, so the
 * controls keep their width.
 * @param page the page shown, from 1
 * @param count how many pages there are
 * @returns the places, in order
 */
export function listPageNumbers(page: number, count: number): ListPageNumber[] {
  const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
  if (count <= NUMBER_PLACES)
    return range(1, count);
  if (page <= 4) {
    return [
      ...range(1, 5),
      "gap",
      count,
    ];
  }
  if (page >= count - 3) {
    return [
      1,
      "gap",
      ...range(count - 4, count),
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
