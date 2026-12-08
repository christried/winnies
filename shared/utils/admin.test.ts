import { describe, expect, it } from "vitest";
import { isAdmin, mayChangeAccount, mayDeleteOwnAccount } from "./admin";

// Who gets into the admin panel (#584): an Owner with the role `admin`, and nobody else. Every guard asks this one
// function: the admin API's (`server/utils/admin-handler.ts`), the pages' middleware and the account menu.
describe("who is an Admin", () => {
  it("an Owner with the role `admin` is", () => {
    expect(isAdmin({ role: "admin" })).toBe(true);
  });

  it.each([
    [
      "an Owner with the role `user`",
      { role: "user" },
    ],
    ["an Owner without a role", {}],
    [
      "an Owner whose role is null",
      { role: null },
    ],
    [
      "a role in another case",
      { role: "Admin" },
    ],
    [
      "a role with a blank",
      { role: "admin " },
    ],
    [
      "a role that is no string",
      { role: true },
    ],
    ["nobody (signed out)", null],
    ["nobody (undefined)", undefined],
  ])("%s is not", (_who, user) => {
    expect(isAdmin(user)).toBe(false);
  });
});

// What an Admin may do to an Owner's account in the panel (#586, spec #566 story 48): to anyone's but their own, so
// that no Admin deletes themselves or takes their own role away and locks themselves out.
describe("whose account an Admin may change", () => {
  const ADMIN_ID = "00000000-0000-4000-8000-000000000001";

  it("another Owner's", () => {
    expect(mayChangeAccount(ADMIN_ID, "00000000-0000-4000-8000-000000000002")).toBe(true);
  });

  it("never their own", () => {
    expect(mayChangeAccount(ADMIN_ID, ADMIN_ID)).toBe(false);
  });

  // Postgres reads a uuid in capitals as the same uuid, and the route takes one.
  it("never their own, written in capitals", () => {
    expect(mayChangeAccount(ADMIN_ID, ADMIN_ID.toUpperCase())).toBe(false);
  });
});

// Deleting one's own account on the Profile (#616, spec #602 story 77): any Owner's but an Admin's, so that the admin
// panel never loses its last Admin. The route asks this first; the delete's own SQL checks the role again.
describe("who may delete their own account", () => {
  it("an Owner with the role `user`", () => {
    expect(mayDeleteOwnAccount({ role: "user" })).toBe(true);
  });

  it("an Owner without a role", () => {
    expect(mayDeleteOwnAccount({})).toBe(true);
  });

  it("never an Admin", () => {
    expect(mayDeleteOwnAccount({ role: "admin" })).toBe(false);
  });
});
