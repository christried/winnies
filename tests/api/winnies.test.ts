import type { SignedInOwner } from "../support/owner";
import { describe, expect, it } from "vitest";
import { isShareCode } from "../../shared/utils/share-links";
import { signInAsOwner } from "../support/owner";
import { api } from "./api";
import { createWinnie, expectError, expectValidationError, postWinnie, winnieWith } from "./helpers";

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

describe("the Owner's Winnie list", () => {
  async function listedCounts(owner: SignedInOwner): Promise<Record<string, { wonCount: number; challengeCount: number }>> {
    const listed: { id: string; wonCount: number; challengeCount: number }[] = await (await api("/api/winnies", { as: owner })).json();
    return Object.fromEntries(listed.map(({ id, wonCount, challengeCount }) => [
      id,
      { wonCount, challengeCount },
    ]));
  }

  it("carries each Winnie's won and total Challenge counts", async () => {
    const owner = await signInAsOwner();
    const empty = await createWinnie(owner, "Empty");
    const { winnie: half, challenges: [first] } = await winnieWith(owner, [
      { game: "One" },
      { game: "Two" },
      { game: "Three" },
    ], "Half");
    const { winnie: done, challenges: [only] } = await winnieWith(owner, [
      { game: "Only" },
    ], "Done");
    await win(owner, first.id);
    await win(owner, only.id);

    expect(await listedCounts(owner)).toEqual({
      [empty.id]: { wonCount: 0, challengeCount: 0 },
      [half.id]: { wonCount: 1, challengeCount: 3 },
      [done.id]: { wonCount: 1, challengeCount: 1 },
    });
  });

  it("counts an un-won Challenge as open again", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [first] } = await winnieWith(owner, [
      { game: "One" },
      { game: "Two" },
    ]);
    await win(owner, first.id);
    await win(owner, first.id, "todo");

    expect((await listedCounts(owner))[winnie.id]).toEqual({ wonCount: 0, challengeCount: 2 });
  });

  it("counts only the Owner's own Winnies' Challenges", async () => {
    const owner = await signInAsOwner();
    const other = await signInAsOwner();
    const { winnie } = await winnieWith(owner, [
      { game: "One" },
    ]);
    const { challenges: [theirs] } = await winnieWith(other, [
      { game: "Theirs" },
      { game: "Theirs too" },
    ]);
    await win(other, theirs.id);

    expect(await listedCounts(owner)).toEqual({
      [winnie.id]: { wonCount: 0, challengeCount: 1 },
    });
  });
});

// Wins a Challenge, or un-wins it with any other status.
async function win(owner: SignedInOwner, challengeId: string, status = "won"): Promise<void> {
  const response = await api(`/api/challenges/${challengeId}`, {
    as: owner,
    method: "PATCH",
    json: { status },
  });
  expect(response.status).toBe(200);
}
