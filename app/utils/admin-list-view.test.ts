import { describe, expect, it } from "vitest";
import { adminPageWindow } from "../../shared/utils/admin-pages";
import { adminPagingQuery, adminViewQuery, readAdminPaging, readPageSize } from "./admin-list-view";

// The address of the admin panel's lists in pages (spec #808 stories 2 to 5, #832), and where a page starts.

describe("readPageSize", () => {
  it("reads 10, 25 and 50", () => {
    expect(readPageSize("10")).toBe(10);
    expect(readPageSize("25")).toBe(25);
    expect(readPageSize("50")).toBe(50);
  });

  it("is 10 for none, another number, a text or the key twice", () => {
    expect(readPageSize(undefined)).toBe(10);
    expect(readPageSize("20")).toBe(10);
    expect(readPageSize("lots")).toBe(10);
    expect(readPageSize(["25", "50"])).toBe(10);
  });
});

describe("the address of a list's page", () => {
  it("reads the page and the size", () => {
    expect(readAdminPaging({ page: "3", size: "25" })).toEqual({ page: 3, size: 25 });
    expect(readAdminPaging({})).toEqual({ page: 1, size: 10 });
  });

  it("leaves out the first page and the size of 10, and keeps the rest of the query", () => {
    expect(adminPagingQuery({ filter: "all", page: "4" }, { page: 1, size: 10 })).toEqual({ filter: "all" });
    expect(adminPagingQuery({ filter: "all" }, { page: 2, size: 50 })).toEqual({ filter: "all", page: "2", size: "50" });
  });

  it("goes back to page 1 when what the list shows changes, and keeps the size", () => {
    expect(adminViewQuery({ page: "3", size: "25", search: "ring" }, { filter: "approved", search: undefined }))
      .toEqual({ size: "25", filter: "approved" });
  });
});

describe("adminPageWindow", () => {
  it("starts a page after the pages before it", () => {
    expect(adminPageWindow(137, { page: 3, size: 25 })).toEqual({ page: 3, offset: 50 });
  });

  it("answers the last page for one past the end, and page 1 for an empty list", () => {
    expect(adminPageWindow(137, { page: 9, size: 50 })).toEqual({ page: 3, offset: 100 });
    expect(adminPageWindow(0, { page: 2, size: 10 })).toEqual({ page: 1, offset: 0 });
  });
});
