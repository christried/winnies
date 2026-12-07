import { describe, expect, it } from "vitest";
import { ADMIN_OWNER_NAME, devOwnerRole } from "./dev-owner-role";
import { parseSignInQuery } from "./sign-in-query";

// Which dev Owner the dev sign-in makes an Admin (#584): the one named `admin`, and no other. The handler
// (sign-in.ts) writes what this returns and nothing else about a role; the route exists only in the dev and staging
// builds (stage.ts, tests/build/dev-sign-in.test.ts), and the test builds carry none, so the rule is pinned here.
describe("the dev Owner's role", () => {
  it("the dev Owner `admin` is an Admin", () => {
    expect(ADMIN_OWNER_NAME).toBe("admin");
    expect(devOwnerRole("admin")).toEqual({ role: "admin" });
  });

  it("`?as=admin` is that dev Owner, in any case", () => {
    expect(devOwnerRole(parseSignInQuery({ as: "admin" }).ownerName)).toEqual({ role: "admin" });
    expect(devOwnerRole(parseSignInQuery({ as: "Admin" }).ownerName)).toEqual({ role: "admin" });
  });

  it.each([
    "owner",
    "admin-2",
    "admins",
    "administrator",
    "not-admin",
    "a",
    "",
  ])("the dev Owner %j gets no role written: a new one is a `user`, an old one keeps theirs", (name) => {
    expect(devOwnerRole(name)).toEqual({});
  });

  it("the default dev Owner gets no role written", () => {
    expect(devOwnerRole(parseSignInQuery({}).ownerName)).toEqual({});
  });
});
