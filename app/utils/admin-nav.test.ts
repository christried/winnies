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
    // The Catalog's lists, and a Game opened from one of them (spec #654), belong to the Catalog.
    ["/admin/catalog", "catalog"],
    ["/admin/catalog/", "catalog"],
    ["/admin/catalog/time-checks", "catalog"],
    ["/admin/catalog/games/00000000-0000-4000-8000-000000000001", "catalog"],
  ])("%s is %s", (path, page) => {
    expect(adminPageOf(path)).toBe(page);
  });

  it("is none for an address outside the panel's pages", () => {
    expect(adminPageOf("/admin/ownersx")).toBeNull();
    expect(adminPageOf("/admin/catalogue")).toBeNull();
    expect(adminPageOf("/")).toBeNull();
  });
});

describe("the admin panel's pages", () => {
  it("are Winnies, Owners and the Catalog, in English and in German", () => {
    expect(ADMIN_PAGES.map(({ to }) => to)).toEqual(["/admin", "/admin/owners", "/admin/catalog"]);
    expect(ADMIN_PAGES.map(({ label }) => translatorFor("en")(label))).toEqual(["Winnies", "Owners", "Catalog"]);
    expect(ADMIN_PAGES.map(({ label }) => translatorFor("de")(label))).toEqual(["Winnies", "Owner", "Katalog"]);
  });
});
