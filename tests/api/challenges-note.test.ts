import type { SignedInOwner } from "../support/owner";
import { describe, expect, it } from "vitest";
import { signInAsOwner } from "../support/owner";
import { shareApiPath } from "../support/share-address";
import { api } from "./api";
import { createChallenge, createWinnie, duplicateChallenge, expectError, expectValidationError, patchChallenge, readChallenges, winnieWith } from "./helpers";

// A Challenge's Note (#581): written, changed and removed through the Owner's edit, kept through everything else the
// Owner does to the Challenge, and carried by the public payload.

async function noteOf(owner: SignedInOwner, winnieId: string, challengeId: string): Promise<string | null | undefined> {
  return (await readChallenges(owner, winnieId)).find(challenge => challenge.id === challengeId)?.note;
}

async function editOk(owner: SignedInOwner, challengeId: string, body: unknown) {
  const response = await patchChallenge(owner, challengeId, body);
  expect(response.status).toBe(200);
  return response.json();
}

describe("a Challenge's Note", () => {
  it("a new Challenge has no note", async () => {
    const owner = await signInAsOwner();
    const { id: winnieId } = await createWinnie(owner);
    const challenge = await createChallenge(owner, winnieId, { game: "Hollow Knight" });

    expect(challenge.note).toBeNull();
    expect(await noteOf(owner, winnieId, challenge.id)).toBeNull();
  });

  it("an Owner writes, changes and removes a note", async () => {
    const owner = await signInAsOwner();
    const { id: winnieId } = await createWinnie(owner);
    const challenge = await createChallenge(owner, winnieId, { game: "Hollow Knight", spec: "no hits" });

    const written = await editOk(owner, challenge.id, { note: "  Pantheon 5 counts.\nNo charms.  " });
    expect(written).toMatchObject({ note: "Pantheon 5 counts.\nNo charms.", game: "Hollow Knight", spec: "no hits" });
    expect(await noteOf(owner, winnieId, challenge.id)).toBe("Pantheon 5 counts.\nNo charms.");

    await editOk(owner, challenge.id, { note: "Steel Soul" });
    expect(await noteOf(owner, winnieId, challenge.id)).toBe("Steel Soul");

    expect((await editOk(owner, challenge.id, { note: "" })).note).toBeNull();
    expect(await noteOf(owner, winnieId, challenge.id)).toBeNull();

    await editOk(owner, challenge.id, { note: "back again" });
    expect((await editOk(owner, challenge.id, { note: null })).note).toBeNull();
    expect(await noteOf(owner, winnieId, challenge.id)).toBeNull();
  });

  it("a note of only blanks is no note", async () => {
    const owner = await signInAsOwner();
    const { id: winnieId } = await createWinnie(owner);
    const challenge = await createChallenge(owner, winnieId, { game: "Hollow Knight" });
    await editOk(owner, challenge.id, { note: "Steel Soul" });

    await editOk(owner, challenge.id, { note: "  \n\t " });

    expect(await noteOf(owner, winnieId, challenge.id)).toBeNull();
  });

  it("an edit that leaves the note out keeps it", async () => {
    const owner = await signInAsOwner();
    const { id: winnieId } = await createWinnie(owner);
    const challenge = await createChallenge(owner, winnieId, { game: "Hollow Knight" });
    await editOk(owner, challenge.id, { note: "Steel Soul" });

    await editOk(owner, challenge.id, { game: "Silksong" });

    expect(await noteOf(owner, winnieId, challenge.id)).toBe("Steel Soul");
  });

  it("a note of 200 characters is accepted and one of 201 refused", async () => {
    const owner = await signInAsOwner();
    const { id: winnieId } = await createWinnie(owner);
    const challenge = await createChallenge(owner, winnieId, { game: "Hollow Knight" });

    await editOk(owner, challenge.id, {
      note: "a".repeat(200),
    });
    await expectValidationError(await patchChallenge(owner, challenge.id, {
      note: "b".repeat(201),
    }), "note", "note-too-long");

    expect(await noteOf(owner, winnieId, challenge.id)).toBe("a".repeat(200));
  });

  it("markup in a note is stored as the text it is", async () => {
    const owner = await signInAsOwner();
    const { id: winnieId } = await createWinnie(owner);
    const challenge = await createChallenge(owner, winnieId, { game: "Hollow Knight" });

    await editOk(owner, challenge.id, { note: "<script>alert(1)</script> **bold**" });

    expect(await noteOf(owner, winnieId, challenge.id)).toBe("<script>alert(1)</script> **bold**");
  });

  it("another Owner cannot write a note on my Challenge", async () => {
    const me = await signInAsOwner();
    const other = await signInAsOwner();
    const { id: winnieId } = await createWinnie(me);
    const challenge = await createChallenge(me, winnieId, { game: "Hollow Knight" });

    await expectError(await patchChallenge(other, challenge.id, { note: "mine now" }), 403, "not-your-challenge");

    expect(await noteOf(me, winnieId, challenge.id)).toBeNull();
  });

  it("a note stays through reordering, pinning, winning and un-winning", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [first, second] } = await winnieWith(owner, [
      { game: "Hollow Knight" },
      { game: "Celeste" },
    ]);
    await editOk(owner, first.id, { note: "Steel Soul" });

    const reordered = await api(`/api/winnies/${winnie.id}/reorder`, {
      as: owner,
      method: "POST",
      json: {
        ids: [second.id, first.id],
      },
    });
    expect(reordered.ok).toBe(true);
    expect(await noteOf(owner, winnie.id, first.id)).toBe("Steel Soul");

    expect((await editOk(owner, first.id, { pinned: true })).note).toBe("Steel Soul");
    expect((await editOk(owner, first.id, { status: "won" })).note).toBe("Steel Soul");
    expect(await noteOf(owner, winnie.id, first.id)).toBe("Steel Soul");
    expect((await editOk(owner, first.id, { status: "todo" })).note).toBe("Steel Soul");
    expect(await noteOf(owner, winnie.id, first.id)).toBe("Steel Soul");
  });

  it("duplicating a Challenge copies its note", async () => {
    const owner = await signInAsOwner();
    const { id: winnieId } = await createWinnie(owner);
    const challenge = await createChallenge(owner, winnieId, { game: "Hollow Knight" });
    await editOk(owner, challenge.id, { note: "Steel Soul\nNo charms" });

    const duplicated = await duplicateChallenge(owner, challenge.id);
    expect(duplicated.status).toBe(200);
    const copy = await duplicated.json();

    expect(copy.id).not.toBe(challenge.id);
    expect(await noteOf(owner, winnieId, copy.id)).toBe("Steel Soul\nNo charms");
  });

  it("the public payload carries each Challenge's note", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [noted, plain] } = await winnieWith(owner, [
      { game: "Hollow Knight" },
      { game: "Celeste" },
    ]);
    await editOk(owner, noted.id, { note: "Steel Soul\nNo charms" });

    const response = await api(shareApiPath(winnie));
    expect(response.status).toBe(200);
    const { winnie: shared } = await response.json();

    expect(shared.challenges.find((challenge: { id: string }) => challenge.id === noted.id).note).toBe("Steel Soul\nNo charms");
    expect(shared.challenges.find((challenge: { id: string }) => challenge.id === plain.id).note).toBeNull();
  });
});
