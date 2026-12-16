import { describe, expect, it } from "vitest";
import { adminPageWindow } from "../../shared/utils/admin-pages";
import { adminPageAfterLeaving, adminPagingQuery, adminViewQuery, adminWinniesApiQuery, adminWinniesViewChanges, readAdminPaging, readAdminWinniesView, readPageSize } from "./admin-list-view";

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

describe("the page to go to once rows left the page shown", () => {
  // A check or a Review given takes its row out of the list while the page keeps showing it (#832): the rows after it
  // move up, a row of the next page onto this one

  it("is the page asked for when no row left", () => {
    expect(adminPageAfterLeaving(2, 1, 0)).toBe(2);
    expect(adminPageAfterLeaving(5, 2, 0)).toBe(5);
  });

  it("is one page back for a later page, the page now holding its first row, however many left", () => {
    expect(adminPageAfterLeaving(2, 1, 1)).toBe(1);
    expect(adminPageAfterLeaving(2, 1, 10)).toBe(1);
    expect(adminPageAfterLeaving(5, 2, 3)).toBe(4);
  });

  it("is the page asked for before the page shown: the rows before it stay where they were", () => {
    expect(adminPageAfterLeaving(1, 3, 4)).toBe(1);
    expect(adminPageAfterLeaving(2, 3, 10)).toBe(2);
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

// The Winnies' search, Winnie states, Game Mode and sort in the address (spec #808 stories 30 to 32, #833).
describe("the address of the admin panel's Winnies", () => {
  it("reads the search, the states on in the chips' order, the Game Mode and the sort", () => {
    expect(readAdminWinniesView({
      search: "kitty",
      state: "complete,running",
      mode: "gauntlet",
      sort: "played-oldest",
    })).toEqual({
      search: "kitty",
      states: ["running", "complete"],
      mode: "gauntlet",
      sort: "played-oldest",
    });
  });

  it("is every Winnie, the newest created first, for none or what it does not know", () => {
    const all = {
      search: "",
      states: [],
      mode: "all",
      sort: "created-newest",
    };
    expect(readAdminWinniesView({})).toEqual(all);
    expect(readAdminWinniesView({ state: "sleeping", mode: "coop", sort: "best" })).toEqual(all);
    expect(readAdminWinniesView({ state: "sleeping,paused" }).states).toEqual(["paused"]);
  });

  it("writes each part, leaving out the defaults", () => {
    expect(adminWinniesViewChanges({
      states: ["running", "paused"],
      mode: "standard",
      sort: "played-newest",
    })).toEqual({
      state: "running,paused",
      mode: "standard",
      sort: "played-newest",
    });
    expect(adminWinniesViewChanges({ states: [], mode: "all", sort: "created-newest" })).toEqual({
      state: undefined,
      mode: undefined,
      sort: undefined,
    });
    expect(adminWinniesViewChanges({ sort: "created-oldest" })).toEqual({ sort: "created-oldest" });
  });

  it("asks the API for the same, without what is every Winnie", () => {
    expect(adminWinniesApiQuery({
      search: "kitty",
      states: ["running", "paused"],
      mode: "gauntlet",
      sort: "played-newest",
    })).toEqual({
      text: "kitty",
      state: "running,paused",
      mode: "gauntlet",
      sort: "played-newest",
    });
    expect(adminWinniesApiQuery({
      search: "",
      states: [],
      mode: "all",
      sort: "created-newest",
    })).toEqual({
      text: "",
      sort: "created-newest",
    });
  });
});
