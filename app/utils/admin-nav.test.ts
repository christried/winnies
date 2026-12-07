import { describe, expect, it } from "vitest";
import { translatorFor } from "../../tests/support/translator";
import { ADMIN_PAGES, adminPageOf } from "./admin-nav";

// The admin panel's navigation between its pages (#586): which one an address belongs to, so the nav marks it.
describe("the admin page an address belongs to", () => {
  it.each([
    ["/admin", "winnies"],
    ["/admin/", "winnies"],
    // A single Winnie (#585) belongs to the list of Winnies.
    ["/admin/winnies/00000000-0000-4000-8000-000000000001", "winnies"],
    ["/admin/owners", "owners"],
    ["/admin/owners/", "owners"],
  ])("%s is %s", (path, page) => {
    expect(adminPageOf(path)).toBe(page);
  });

  it("is none for an address outside the panel's pages", () => {
    expect(adminPageOf("/admin/ownersx")).toBeNull();
    expect(adminPageOf("/")).toBeNull();
  });
});

describe("the admin panel's pages", () => {
  it("are Winnies and Owners, in English and in German", () => {
    expect(ADMIN_PAGES.map(({ to }) => to)).toEqual(["/admin", "/admin/owners"]);
    expect(ADMIN_PAGES.map(({ label }) => translatorFor("en")(label))).toEqual(["Winnies", "Owners"]);
    expect(ADMIN_PAGES.map(({ label }) => translatorFor("de")(label))).toEqual(["Winnies", "Owner"]);
  });
});
