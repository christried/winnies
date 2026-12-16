import { describe, expect, it } from "vitest";
import { listPageCount, pageHolding, pageNumbers, pageSlice, readPage } from "./pages";

// A list in pages (#824, spec #806 stories 23 to 28): the Profile's Winnies, and the admin panel's lists after it (#832).

describe("listPageCount", () => {
  it("is one page for an empty list and for a list that fills one page", () => {
    expect(listPageCount(0, 12)).toBe(1);
    expect(listPageCount(12, 12)).toBe(1);
  });

  it("counts a part-filled last page", () => {
    expect(listPageCount(13, 12)).toBe(2);
    expect(listPageCount(17, 4)).toBe(5);
  });
});

describe("pageHolding", () => {
  it("is the page a given row is on, the first row being 0", () => {
    expect(pageHolding(0, 12)).toBe(1);
    expect(pageHolding(11, 12)).toBe(1);
    expect(pageHolding(12, 12)).toBe(2);
    expect(pageHolding(12, 4)).toBe(4);
    expect(pageHolding(12, 8)).toBe(2);
  });
});

describe("pageSlice", () => {
  it("is the rows of a page", () => {
    const rows = ["a", "b", "c", "d", "e"];
    expect(pageSlice(rows, 1, 2)).toEqual(["a", "b"]);
    expect(pageSlice(rows, 3, 2)).toEqual(["e"]);
  });

  it("shows the last page for a page past the end, and the first for one before it", () => {
    const rows = ["a", "b", "c", "d", "e"];
    expect(pageSlice(rows, 9, 2)).toEqual(["e"]);
    expect(pageSlice(rows, 0, 2)).toEqual(["a", "b"]);
  });
});

describe("pageNumbers", () => {
  it("names every page up to seven", () => {
    expect(pageNumbers(1, 1)).toEqual([1]);
    expect(pageNumbers(3, 7)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it("past seven, keeps seven places: the first and last page, the current one with its neighbours, gaps between", () => {
    expect(pageNumbers(1, 20)).toEqual([1, 2, 3, 4, 5, "gap", 20]);
    expect(pageNumbers(4, 20)).toEqual([1, 2, 3, 4, 5, "gap", 20]);
    expect(pageNumbers(5, 20)).toEqual([1, "gap", 4, 5, 6, "gap", 20]);
    expect(pageNumbers(17, 20)).toEqual([1, "gap", 16, 17, 18, 19, 20]);
    expect(pageNumbers(20, 20)).toEqual([1, "gap", 16, 17, 18, 19, 20]);
  });
});

describe("readPage", () => {
  it("reads a page number from the address", () => {
    expect(readPage("3")).toBe(3);
    expect(readPage(["2"])).toBe(2);
  });

  it("is the first page for none, or for anything that is not a whole number from 1 up", () => {
    expect(readPage(undefined)).toBe(1);
    expect(readPage(null)).toBe(1);
    expect(readPage("0")).toBe(1);
    expect(readPage("-2")).toBe(1);
    expect(readPage("2.5")).toBe(1);
    expect(readPage("two")).toBe(1);
    expect(readPage(["2", "3"])).toBe(1);
  });
});
