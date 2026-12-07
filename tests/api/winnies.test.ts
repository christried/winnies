import type { SignedInOwner } from "../support/owner";
import { describe, expect, it } from "vitest";
import { isShareCode } from "../../shared/utils/share-links";
import { signInAsOwner } from "../support/owner";
import { api } from "./api";
import { expectError, expectValidationError, postWinnie } from "./helpers";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

async function listedIds(owner: SignedInOwner): Promise<string[]> {
  const listed = await (await api("/api/winnies", { as: owner })).json();
  return listed.map((winnie: { id: string }) => winnie.id);
}

describe("creating a Winnie", () => {
  it("a signed-in Owner creates a Winnie", async () => {
    const owner = await signInAsOwner();

    const created = await api("/api/winnies", {
      as: owner,
      method: "POST",
      json: { name: "First Winnie" },
    });

    expect(created.status).toBe(200);
    const winnie = await created.json();
    expect(winnie).toMatchObject({
      name: "First Winnie",
      ownerId: owner.user.id,
      totalAccumulatedSeconds: 0,
      totalRunningSince: null,
    });
    expect(winnie.id).toMatch(UUID);
    expect(winnie.shareSlug).toMatch(UUID);
    expect(isShareCode(winnie.shareCode)).toBe(true);

    // Seen through the API: the database held the row.
    const listed = await (await api("/api/winnies", { as: owner })).json();
    expect(listed.map((w: { id: string }) => w.id)).toEqual([winnie.id]);
  });

  it("the same request signed out is rejected", async () => {
    const owner = await signInAsOwner();

    const rejected = await api("/api/winnies", {
      method: "POST",
      json: { name: "First Winnie" },
    });

    await expectError(rejected, 401, "not-signed-in");

    const listed = await (await api("/api/winnies", { as: owner })).json();
    expect(listed).toEqual([]);
  });

  it("a new Winnie starts with playersOn off and both timestamps set", async () => {
    const owner = await signInAsOwner();

    const winnie = await (await postWinnie(owner, { name: "Fresh" })).json();

    expect(winnie.playersOn).toBe(false);
    expect(Number.isNaN(Date.parse(winnie.createdAt))).toBe(false);
    expect(Number.isNaN(Date.parse(winnie.updatedAt))).toBe(false);
  });

  it("an empty name is a validation error and creates nothing", async () => {
    const owner = await signInAsOwner();

    await expectValidationError(await postWinnie(owner, { name: "" }), "name", "name-required");

    expect(await listedIds(owner)).toEqual([]);
  });

  it("a name of only spaces is treated as empty", async () => {
    const owner = await signInAsOwner();

    await expectValidationError(await postWinnie(owner, { name: "   " }), "name", "name-required");

    expect(await listedIds(owner)).toEqual([]);
  });

  it("a body without a name is a validation error", async () => {
    const owner = await signInAsOwner();

    const refused = await postWinnie(owner, {});

    expect(refused.status).toBe(422);
    const body = await refused.json();
    expect(body.data.fieldErrors.name).toHaveLength(1);
    expect(await listedIds(owner)).toEqual([]);
  });

  it("a name of 31 characters is refused", async () => {
    const owner = await signInAsOwner();

    await expectValidationError(await postWinnie(owner, {
      name: "x".repeat(31),
    }), "name", "name-too-long");

    expect(await listedIds(owner)).toEqual([]);
  });

  it("a name of 30 characters is accepted", async () => {
    const owner = await signInAsOwner();

    const created = await postWinnie(owner, {
      name: "x".repeat(30),
    });

    expect(created.status).toBe(200);
    expect((await created.json()).name).toBe("x".repeat(30));
  });

  it("a name of one character is accepted", async () => {
    const owner = await signInAsOwner();

    const created = await postWinnie(owner, { name: "x" });

    expect(created.status).toBe(200);
    expect((await created.json()).name).toBe("x");
  });

  it("surrounding spaces are trimmed before the limit is checked, and the trimmed name is stored", async () => {
    const owner = await signInAsOwner();

    const created = await postWinnie(owner, { name: `  ${"x".repeat(30)}  ` });

    expect(created.status).toBe(200);
    expect((await created.json()).name).toBe("x".repeat(30));
    const listed = await (await api("/api/winnies", { as: owner })).json();
    expect(listed[0].name).toBe("x".repeat(30));
  });

  it("an ownerId in the body is ignored", async () => {
    const owner = await signInAsOwner();
    const other = await signInAsOwner();

    const created = await postWinnie(owner, { name: "Mine", ownerId: other.user.id });

    expect(created.status).toBe(200);
    expect((await created.json()).ownerId).toBe(owner.user.id);
    expect(await listedIds(other)).toEqual([]);
  });
});
