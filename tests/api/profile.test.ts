import { describe, expect, it } from "vitest";
import { signInAsOwner } from "../support/owner";
import { api } from "./api";

// The Profile's address (#612, spec #602): the signed-in Owner's own page, behind the Workspace's guard.

describe("the Profile's address", () => {
  it("sends a signed-out visitor to /, the visitor's Landing", async () => {
    const answer = await api("/profile", { redirect: "manual" });

    expect(answer.status).toBe(302);
    expect(answer.headers.get("location")).toBe("/");
  });

  it("serves the page to a signed-in Owner", async () => {
    const owner = await signInAsOwner("kittyspeedruns");

    const answer = await api("/profile", { as: owner, redirect: "manual" });

    expect(answer.status).toBe(200);
  });
});
