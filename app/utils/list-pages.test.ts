import { describe, expect, it } from "vitest";
import { listPageCount, listPageHolding, listPageNumbers, listPageSize } from "./list-pages";

// The Profile's Winnies in pages of four rows (#824, spec #806 stories 23 to 28).
describe("listPageSize", () => {
  it("is four rows of the grid's columns: 12 at three, 8 at two, 4 at one", () => {
    expect(listPageSize(3)).toBe(12);
    expect(listPageSize(2)).toBe(8);
    expect(listPageSize(1)).toBe(4);
  });

  it("is one column's four rows while the grid has no columns yet", () => {
    expect(listPageSize(0)).toBe(4);
  });
});

describe("listPageHolding", () => {
  it("is the page the item at an index stands on", () => {
    expect(listPageHolding(0, 12)).toBe(1);
    expect(listPageHolding(11, 12)).toBe(1);
    expect(listPageHolding(12, 12)).toBe(2);
    expect(listPageHolding(25, 4)).toBe(7);
  });

  // A resize keeps the page that holds the first item shown (story 26).
  it("keeps the first item shown on screen when the page size changes", () => {
    // Page 3 at three columns starts with the 25th item; at one column it is on page 7, at two on page 4.
    const first = (3 - 1) * 12;
    expect(listPageHolding(first, 4)).toBe(7);
    expect(listPageHolding(first, 8)).toBe(4);
    // And back: page 7 at one column starts with the 25th item, which page 3 at three columns holds.
    expect(listPageHolding((7 - 1) * 4, 12)).toBe(3);
  });
});

describe("listPageCount", () => {
  it("is how many pages the items fill, the last one partly", () => {
    expect(listPageCount(24, 12)).toBe(2);
    expect(listPageCount(25, 12)).toBe(3);
    expect(listPageCount(4, 4)).toBe(1);
  });

  it("is one page for no items", () => {
    expect(listPageCount(0, 12)).toBe(1);
  });
});

// Under the list the controls show the page numbers (story 24): every one while there are few, else the first, the
// last and the current one with its neighbours, a gap where numbers are left out.
describe("listPageNumbers", () => {
  it("shows every page up to seven", () => {
    expect(listPageNumbers(1, 5)).toEqual([1, 2, 3, 4, 5]);
    expect(listPageNumbers(4, 7)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it("shows the first, the last, the current page and its neighbours beyond seven, a gap for the rest", () => {
    expect(listPageNumbers(10, 20)).toEqual([1, "gap", 9, 10, 11, "gap", 20]);
  });

  it("keeps seven places near either end, so the controls don't change width", () => {
    expect(listPageNumbers(1, 20)).toEqual([1, 2, 3, 4, 5, "gap", 20]);
    expect(listPageNumbers(4, 20)).toEqual([1, 2, 3, 4, 5, "gap", 20]);
    expect(listPageNumbers(5, 20)).toEqual([1, "gap", 4, 5, 6, "gap", 20]);
    expect(listPageNumbers(17, 20)).toEqual([1, "gap", 16, 17, 18, 19, 20]);
    expect(listPageNumbers(20, 20)).toEqual([1, "gap", 16, 17, 18, 19, 20]);
  });
});
