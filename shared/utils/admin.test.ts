import { describe, expect, it } from "vitest";
import { isAdmin } from "./admin";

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
