import type { SignedInOwner } from "../support/owner";
import type { ChallengeRow, CompletionResult } from "../support/rows";
import { describe, expect, it } from "vitest";
import { signInAsOwner } from "../support/owner";
import { api } from "./api";
import { createChallenge, createWinnie, deleteChallenge, duplicateChallenge, expectValidationError, findChallenge, ISO, patchChallenge, readChallenges, readWinnie, winnieWith } from "./helpers";

const TARGET_MESSAGE = "Use a whole number from 1 to 9999.";

// An accepted edit: the answer, checked against what the Owner then reads on the Winnie.
async function editOk(owner: SignedInOwner, winnieId: string, challengeId: string, body: unknown): Promise<ChallengeRow & Partial<CompletionResult>> {
  const response = await patchChallenge(owner, challengeId, body);
  expect(response.status).toBe(200);
  const answered: ChallengeRow & Partial<CompletionResult> = await response.json();
  const stored = findChallenge(await readWinnie(owner, winnieId), challengeId);
  expect(answered).toMatchObject(stored);
  return answered;
}

// Puts a Counter at a count, through the Counter's own route.
async function countTo(owner: SignedInOwner, challengeId: string, count: number): Promise<void> {
  const response = await api(`/api/challenges/${challengeId}/counter`, {
    as: owner,
    method: "PATCH",
    json: { op: "set", count },
  });
  expect(response.status).toBe(200);
}

describe("editing a Challenge", () => {
  it("an Owner edits a Challenge's game and spec", async () => {
    const owner = await signInAsOwner();
    const { id: winnieId } = await createWinnie(owner);
    const challenge = await createChallenge(owner, winnieId, { game: "Hollow Knight", spec: "no hits" });

    const gameEdited = await patchChallenge(owner, challenge.id, { game: "Celeste" });
    expect(gameEdited.status).toBe(200);
    expect(await gameEdited.json()).toMatchObject({ id: challenge.id, game: "Celeste", spec: "no hits" });
    expect((await readChallenges(owner, winnieId))[0]).toMatchObject({ game: "Celeste", spec: "no hits" });

    const specEdited = await patchChallenge(owner, challenge.id, { spec: "all strawberries" });
    expect(specEdited.status).toBe(200);
    expect(await specEdited.json()).toMatchObject({ game: "Celeste", spec: "all strawberries" });
    expect((await readChallenges(owner, winnieId))[0]).toMatchObject({ game: "Celeste", spec: "all strawberries" });

    const specCleared = await patchChallenge(owner, challenge.id, { spec: "" });
    expect(specCleared.status).toBe(200);
    expect((await readChallenges(owner, winnieId))[0]).toMatchObject({ game: "Celeste", spec: "" });
  });

  it("an Owner pins and unpins a Challenge", async () => {
    const owner = await signInAsOwner();
    const { id: winnieId } = await createWinnie(owner);
    const challenge = await createChallenge(owner, winnieId, { game: "Hollow Knight" });

    const pinned = await patchChallenge(owner, challenge.id, { pinned: true });
    expect(pinned.status).toBe(200);
    expect((await pinned.json()).pinned).toBe(true);
    expect((await readChallenges(owner, winnieId))[0]?.pinned).toBe(true);

    const unpinned = await patchChallenge(owner, challenge.id, { pinned: false });
    expect(unpinned.status).toBe(200);
    expect((await unpinned.json()).pinned).toBe(false);
    expect((await readChallenges(owner, winnieId))[0]?.pinned).toBe(false);
  });

  it("a game of 1 and of 80 characters and a spec of 80 characters are accepted", async () => {
    const owner = await signInAsOwner();
    const { id: winnieId } = await createWinnie(owner);
    const challenge = await createChallenge(owner, winnieId, { game: "Hollow Knight" });

    expect((await patchChallenge(owner, challenge.id, { game: "a" })).status).toBe(200);
    expect((await patchChallenge(owner, challenge.id, {
      game: "a".repeat(80),
    })).status).toBe(200);
    expect((await patchChallenge(owner, challenge.id, {
      spec: "b".repeat(80),
    })).status).toBe(200);

    expect((await readChallenges(owner, winnieId))[0]).toMatchObject({
      game: "a".repeat(80),
      spec: "b".repeat(80),
    });
  });

  it("an edit with an invalid game or spec is rejected", async () => {
    const owner = await signInAsOwner();
    const { id: winnieId } = await createWinnie(owner);
    const challenge = await createChallenge(owner, winnieId, { game: "Hollow Knight", spec: "no hits" });

    await expectValidationError(await patchChallenge(owner, challenge.id, { game: "" }), "game", "Game is required");
    await expectValidationError(await patchChallenge(owner, challenge.id, {
      game: "a".repeat(81),
    }), "game", "Game is too long");
    await expectValidationError(await patchChallenge(owner, challenge.id, {
      spec: "a".repeat(81),
    }), "spec", "Spec is too long");

    expect((await readChallenges(owner, winnieId))[0]).toMatchObject({ game: "Hollow Knight", spec: "no hits" });
  });

  it("an edit with nothing to update is rejected", async () => {
    const owner = await signInAsOwner();
    const { id: winnieId } = await createWinnie(owner);
    const challenge = await createChallenge(owner, winnieId, { game: "Hollow Knight", target: 5 });

    const empty = await patchChallenge(owner, challenge.id, {});
    expect(empty.status).toBe(422);
    expect(await empty.text()).toContain("Nothing to update");

    expect((await readChallenges(owner, winnieId))[0]).toMatchObject({ target: 5 });
  });

  it("a whitespace-only game is accepted today", async () => {
    const owner = await signInAsOwner();
    const { id: winnieId } = await createWinnie(owner);
    const challenge = await createChallenge(owner, winnieId, { game: "Hollow Knight" });

    const edited = await patchChallenge(owner, challenge.id, { game: "   " });

    expect(edited.status).toBe(200);
    expect((await readChallenges(owner, winnieId))[0]?.game).toBe("   ");
  });

  it("a status sent with other fields changes only the status today", async () => {
    const owner = await signInAsOwner();
    const { id: winnieId } = await createWinnie(owner);
    const challenge = await createChallenge(owner, winnieId, { game: "Hollow Knight", spec: "no hits" });

    const edited = await patchChallenge(owner, challenge.id, { status: "won", game: "Celeste", pinned: true });

    expect(edited.status).toBe(200);
    expect((await readChallenges(owner, winnieId))[0]).toMatchObject({ status: "won", game: "Hollow Knight", pinned: false });
  });
});

describe("editing a Challenge in one write", () => {
  it("an edit of the game, of the Win Condition or of the Target alone leaves the other two", async () => {
    const owner = await signInAsOwner();
    const { id: winnieId } = await createWinnie(owner);
    const challenge = await createChallenge(owner, winnieId, { game: "Hollow Knight", spec: "no hits", target: 5 });

    expect(await editOk(owner, winnieId, challenge.id, { game: "Celeste" }))
      .toMatchObject({
        game: "Celeste",
        spec: "no hits",
        target: 5,
        count: 0,
        status: "todo",
      });
    expect(await editOk(owner, winnieId, challenge.id, { spec: "all strawberries" }))
      .toMatchObject({
        game: "Celeste",
        spec: "all strawberries",
        target: 5,
        count: 0,
        status: "todo",
      });
    expect(await editOk(owner, winnieId, challenge.id, { target: 8 }))
      .toMatchObject({
        game: "Celeste",
        spec: "all strawberries",
        target: 8,
        count: 0,
        status: "todo",
      });
  });

  it("an edit of all three stores all three", async () => {
    const owner = await signInAsOwner();
    const { id: winnieId } = await createWinnie(owner);
    const challenge = await createChallenge(owner, winnieId, { game: "Hollow Knight", spec: "no hits", target: 5 });
    await countTo(owner, challenge.id, 2);

    expect(await editOk(owner, winnieId, challenge.id, { game: "Celeste", spec: "all strawberries", target: 8 }))
      .toMatchObject({
        game: "Celeste",
        spec: "all strawberries",
        target: 8,
        count: 2,
        status: "todo",
      });
  });

  it("a Target of 1 and of 9999 is accepted, and a Challenge without a Counter gets one at 0", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [challenge] } = await winnieWith(owner, [
      { game: "Hollow Knight" },
      { game: "Stays Open" },
    ]);

    expect(await editOk(owner, winnie.id, challenge.id, { target: 9999 })).toMatchObject({ target: 9999, count: 0, status: "todo" });
    expect(await editOk(owner, winnie.id, challenge.id, { target: 1 })).toMatchObject({ target: 1, count: 0, status: "todo" });
  });

  it("a refused game leaves the Win Condition and the Target unchanged", async () => {
    const owner = await signInAsOwner();
    const { id: winnieId } = await createWinnie(owner);
    const challenge = await createChallenge(owner, winnieId, { game: "Hollow Knight", spec: "no hits", target: 5 });
    await countTo(owner, challenge.id, 4);

    await expectValidationError(await patchChallenge(owner, challenge.id, {
      game: "a".repeat(81),
      spec: "all strawberries",
      target: 3,
    }), "game", "Game is too long");
    await expectValidationError(await patchChallenge(owner, challenge.id, { game: "", spec: "all strawberries", target: 3 }), "game", "Game is required");

    expect((await readChallenges(owner, winnieId))[0]).toMatchObject({
      game: "Hollow Knight",
      spec: "no hits",
      target: 5,
      count: 4,
      status: "todo",
    });
  });

  it("a refused Win Condition leaves the game and the Target unchanged", async () => {
    const owner = await signInAsOwner();
    const { id: winnieId } = await createWinnie(owner);
    const challenge = await createChallenge(owner, winnieId, { game: "Hollow Knight", spec: "no hits", target: 5 });
    await countTo(owner, challenge.id, 4);

    await expectValidationError(await patchChallenge(owner, challenge.id, {
      game: "Celeste",
      spec: "a".repeat(81),
      target: 3,
    }), "spec", "Spec is too long");

    expect((await readChallenges(owner, winnieId))[0]).toMatchObject({
      game: "Hollow Knight",
      spec: "no hits",
      target: 5,
      count: 4,
      status: "todo",
    });
  });

  it("a refused Target leaves the game and the Win Condition unchanged", async () => {
    const owner = await signInAsOwner();
    const { id: winnieId } = await createWinnie(owner);
    const challenge = await createChallenge(owner, winnieId, { game: "Hollow Knight", spec: "no hits", target: 5 });

    for (const target of [0, 10_000, -1, 2.5, "3"]) {
      await expectValidationError(await patchChallenge(owner, challenge.id, {
        game: "Celeste",
        spec: "all strawberries",
        target,
      }), "target", TARGET_MESSAGE);
    }

    expect((await readChallenges(owner, winnieId))[0]).toMatchObject({
      game: "Hollow Knight",
      spec: "no hits",
      target: 5,
      count: 0,
      status: "todo",
    });
  });

  it("a Target lowered to the count, or below it, wins the Challenge", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [toTheCount, belowTheCount] } = await winnieWith(owner, [
      { game: "To the count", target: 5 },
      { game: "Below the count", target: 5 },
      { game: "Stays Open" },
    ]);
    await countTo(owner, toTheCount.id, 3);
    await countTo(owner, belowTheCount.id, 4);

    expect(await editOk(owner, winnie.id, toTheCount.id, { game: "Celeste", target: 3 }))
      .toMatchObject({
        game: "Celeste",
        target: 3,
        count: 3,
        status: "won",
        firstCompletedAt: null,
        firstCompletedNow: false,
      });
    expect(await editOk(owner, winnie.id, belowTheCount.id, { target: 2 }))
      .toMatchObject({
        target: 2,
        count: 2,
        status: "won",
        firstCompletedAt: null,
        firstCompletedNow: false,
      });
  });

  it("a Target raised on a Won Challenge un-wins it and keeps its count", async () => {
    const owner = await signInAsOwner();
    const { id: winnieId } = await createWinnie(owner);
    const challenge = await createChallenge(owner, winnieId, { game: "Hollow Knight", target: 3 });
    await countTo(owner, challenge.id, 3);
    expect((await readChallenges(owner, winnieId))[0]?.status).toBe("won");

    expect(await editOk(owner, winnieId, challenge.id, { spec: "no hits", target: 5 }))
      .toMatchObject({
        spec: "no hits",
        target: 5,
        count: 3,
        status: "todo",
      });
  });

  it("an empty Target removes the Counter, and un-wins a Challenge its Counter had won", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [open, won] } = await winnieWith(owner, [
      { game: "Open", target: 5 },
      { game: "Won", target: 2 },
    ]);
    await countTo(owner, open.id, 4);
    await countTo(owner, won.id, 2);

    expect(await editOk(owner, winnie.id, open.id, { target: null })).toMatchObject({ target: 0, status: "todo" });
    expect(await editOk(owner, winnie.id, won.id, { target: null })).toMatchObject({ target: 0, status: "todo" });
  });

  it("an edit that sends the Target a Won Challenge already has leaves it Won", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [byCounter, byToggle] } = await winnieWith(owner, [
      { game: "Won by its Counter", target: 3 },
      { game: "Won without a Counter" },
      { game: "Stays Open" },
    ]);
    await countTo(owner, byCounter.id, 3);
    expect((await patchChallenge(owner, byToggle.id, { status: "won" })).status).toBe(200);

    expect(await editOk(owner, winnie.id, byCounter.id, { game: "Celeste", target: 3 }))
      .toMatchObject({
        game: "Celeste",
        target: 3,
        count: 3,
        status: "won",
      });
    expect(await editOk(owner, winnie.id, byToggle.id, { game: "Hades", target: null }))
      .toMatchObject({ game: "Hades", target: 0, status: "won" });
  });

  it("an edit that wins the last Open Challenge completes the Winnie and sets first completed at once", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [won, last] } = await winnieWith(owner, [
      { game: "Won already" },
      { game: "Last Open", target: 5 },
    ]);
    expect((await patchChallenge(owner, won.id, { status: "won" })).status).toBe(200);
    await countTo(owner, last.id, 2);
    expect((await readWinnie(owner, winnie.id)).firstCompletedAt).toBeNull();

    const winning = await editOk(owner, winnie.id, last.id, { game: "Celeste", spec: "any%", target: 2 });
    expect(winning).toMatchObject({
      game: "Celeste",
      spec: "any%",
      target: 2,
      count: 2,
      status: "won",
      firstCompletedNow: true,
    });
    expect(winning.firstCompletedAt).toMatch(ISO);
    const completed = await readWinnie(owner, winnie.id);
    expect(completed.challenges.map(challenge => challenge.status)).toEqual(["won", "won"]);
    expect(completed.firstCompletedAt).toBe(winning.firstCompletedAt);

    // Raising the Target un-wins and clears nothing; winning by an edit again sets nothing new.
    expect(await editOk(owner, winnie.id, last.id, { target: 4 })).toMatchObject({ status: "todo", count: 2 });
    expect((await readWinnie(owner, winnie.id)).firstCompletedAt).toBe(winning.firstCompletedAt);

    expect(await editOk(owner, winnie.id, last.id, { target: 1 }))
      .toMatchObject({
        status: "won",
        count: 1,
        firstCompletedAt: winning.firstCompletedAt,
        firstCompletedNow: false,
      });
    expect((await readWinnie(owner, winnie.id)).firstCompletedAt).toBe(winning.firstCompletedAt);
  });
});

describe("duplicating a Challenge", () => {
  it("an Owner duplicates a Challenge", async () => {
    const owner = await signInAsOwner();
    const { id: winnieId } = await createWinnie(owner);
    const first = await createChallenge(owner, winnieId, { game: "First" });
    const middle = await createChallenge(owner, winnieId, { game: "Middle", spec: "no hits", target: 5 });
    const last = await createChallenge(owner, winnieId, { game: "Last" });

    const duplicated = await duplicateChallenge(owner, middle.id);

    expect(duplicated.status).toBe(200);
    const copy: ChallengeRow = await duplicated.json();
    expect(copy.id).not.toBe(middle.id);
    expect(copy).toMatchObject({
      winnieId,
      game: "Middle",
      spec: "no hits",
      target: 5,
      position: 2,
      status: "todo",
      count: 0,
      pinned: false,
    });

    // The copy sits right after the original; what came after it moved up by one.
    const challenges = await readChallenges(owner, winnieId);
    expect(challenges.map(c => [c.id, c.position])).toEqual([
      [first.id, 0],
      [middle.id, 1],
      [copy.id, 2],
      [last.id, 3],
    ]);
  });

  it("duplicating the first and the last Challenge puts the copy right after it", async () => {
    const owner = await signInAsOwner();
    const { id: winnieId } = await createWinnie(owner);
    const first = await createChallenge(owner, winnieId, { game: "First" });
    const last = await createChallenge(owner, winnieId, { game: "Last" });

    const copyOfFirst: ChallengeRow = await (await duplicateChallenge(owner, first.id)).json();
    const copyOfLast: ChallengeRow = await (await duplicateChallenge(owner, last.id)).json();

    const challenges = await readChallenges(owner, winnieId);
    expect(challenges.map(c => [c.id, c.position])).toEqual([
      [first.id, 0],
      [copyOfFirst.id, 1],
      [last.id, 2],
      [copyOfLast.id, 3],
    ]);
  });

  it("duplicating a Counter keeps the Target and resets the count", async () => {
    const owner = await signInAsOwner();
    const { id: winnieId } = await createWinnie(owner);
    const challenge = await createChallenge(owner, winnieId, { game: "Hollow Knight", target: 5 });
    const counted = await api(`/api/challenges/${challenge.id}/counter`, {
      as: owner,
      method: "PATCH",
      json: { op: "set", count: 2 },
    });
    expect(counted.status).toBe(200);

    const duplicated = await duplicateChallenge(owner, challenge.id);

    expect(duplicated.status).toBe(200);
    expect(await duplicated.json()).toMatchObject({ target: 5, count: 0 });
    const challenges = await readChallenges(owner, winnieId);
    expect(challenges.map(c => [c.target, c.count])).toEqual([
      [5, 2],
      [5, 0],
    ]);
  });

  it("duplicating a Won Challenge gives a todo copy", async () => {
    const owner = await signInAsOwner();
    const { id: winnieId } = await createWinnie(owner);
    const challenge = await createChallenge(owner, winnieId, { game: "Hollow Knight" });
    const won = await patchChallenge(owner, challenge.id, { status: "won" });
    expect(won.status).toBe(200);

    const duplicated = await duplicateChallenge(owner, challenge.id);

    expect(duplicated.status).toBe(200);
    expect(await duplicated.json()).toMatchObject({ status: "todo" });
    expect((await readChallenges(owner, winnieId)).map(c => c.status)).toEqual(["won", "todo"]);
  });

  it("duplicating a pinned Challenge gives an unpinned copy", async () => {
    const owner = await signInAsOwner();
    const { id: winnieId } = await createWinnie(owner);
    const challenge = await createChallenge(owner, winnieId, { game: "Hollow Knight" });
    expect((await patchChallenge(owner, challenge.id, { pinned: true })).status).toBe(200);

    const duplicated = await duplicateChallenge(owner, challenge.id);

    expect(duplicated.status).toBe(200);
    expect((await readChallenges(owner, winnieId)).map(c => c.pinned)).toEqual([true, false]);
  });

  it("duplicating a Challenge on a Winnie with 50 Challenges is refused", async () => {
    const owner = await signInAsOwner();
    const { id: winnieId } = await createWinnie(owner);
    let last: ChallengeRow | undefined;
    for (let position = 0; position < 50; position++) {
      last = await createChallenge(owner, winnieId, { game: `Game ${position}` });
    }

    const duplicated = await duplicateChallenge(owner, last!.id);

    expect(duplicated.status).toBe(429);
    expect(await duplicated.text()).toContain("A Winnie can hold 50 Challenges.");
    expect(await readChallenges(owner, winnieId)).toHaveLength(50);
  }, 60_000);

  it("duplicating a Challenge on a Winnie with 49 Challenges gives the 50th", async () => {
    const owner = await signInAsOwner();
    const { id: winnieId } = await createWinnie(owner);
    let last: ChallengeRow | undefined;
    for (let position = 0; position < 49; position++) {
      last = await createChallenge(owner, winnieId, { game: `Game ${position}` });
    }

    const duplicated = await duplicateChallenge(owner, last!.id);

    expect(duplicated.status).toBe(200);
    expect(await readChallenges(owner, winnieId)).toHaveLength(50);
  }, 60_000);
});

describe("deleting a Challenge", () => {
  it("an Owner deletes a Challenge", async () => {
    const owner = await signInAsOwner();
    const { id: winnieId } = await createWinnie(owner);
    const first = await createChallenge(owner, winnieId, { game: "First" });
    const second = await createChallenge(owner, winnieId, { game: "Second" });

    const deleted = await deleteChallenge(owner, first.id);

    expect(deleted.status).toBe(200);
    expect(await deleted.json()).toEqual({
      id: first.id,
      complete: false,
      firstCompletedAt: null,
      firstCompletedNow: false,
    });
    expect((await readChallenges(owner, winnieId)).map(c => c.id)).toEqual([second.id]);
  });

  it("deleting the only Challenge reports not complete", async () => {
    const owner = await signInAsOwner();
    const { id: winnieId } = await createWinnie(owner);
    const challenge = await createChallenge(owner, winnieId, { game: "Hollow Knight" });

    const deleted = await deleteChallenge(owner, challenge.id);

    expect(deleted.status).toBe(200);
    expect(await deleted.json()).toEqual({
      id: challenge.id,
      complete: false,
      firstCompletedAt: null,
      firstCompletedNow: false,
    });
    expect(await readChallenges(owner, winnieId)).toEqual([]);
  });

  it("deleting a Challenge again is refused", async () => {
    const owner = await signInAsOwner();
    const { id: winnieId } = await createWinnie(owner);
    const challenge = await createChallenge(owner, winnieId, { game: "Hollow Knight" });
    expect((await deleteChallenge(owner, challenge.id)).status).toBe(200);

    // A Challenge that is gone reads as one that is not theirs.
    const again = await deleteChallenge(owner, challenge.id);

    expect(again.status).toBe(403);
    expect(await again.text()).toContain("Not your Challenge.");
  });
});

describe("editing, duplicating and deleting without being allowed", () => {
  it("signed out, PATCH /api/challenges/:id is rejected", async () => {
    const owner = await signInAsOwner();
    const { id: winnieId } = await createWinnie(owner);
    const challenge = await createChallenge(owner, winnieId, { game: "Hollow Knight" });

    const valid = await patchChallenge(undefined, challenge.id, { game: "Celeste" });
    expect(valid.status).toBe(401);
    expect(await valid.text()).toContain("You're not signed in.");

    // 401 comes before the validation
    const invalid = await patchChallenge(undefined, challenge.id, { game: "" });
    expect(invalid.status).toBe(401);
    expect(await invalid.text()).toContain("You're not signed in.");

    expect((await readChallenges(owner, winnieId))[0]?.game).toBe("Hollow Knight");
  });

  it("signed out, DELETE /api/challenges/:id is rejected", async () => {
    const owner = await signInAsOwner();
    const { id: winnieId } = await createWinnie(owner);
    const challenge = await createChallenge(owner, winnieId, { game: "Hollow Knight" });

    const rejected = await deleteChallenge(undefined, challenge.id);

    expect(rejected.status).toBe(401);
    expect(await rejected.text()).toContain("You're not signed in.");
    expect((await readChallenges(owner, winnieId)).map(c => c.id)).toEqual([challenge.id]);
  });

  it("signed out, POST /api/challenges/:id/duplicate is rejected", async () => {
    const owner = await signInAsOwner();
    const { id: winnieId } = await createWinnie(owner);
    const challenge = await createChallenge(owner, winnieId, { game: "Hollow Knight" });

    const rejected = await duplicateChallenge(undefined, challenge.id);

    expect(rejected.status).toBe(401);
    expect(await rejected.text()).toContain("You're not signed in.");
    expect((await readChallenges(owner, winnieId)).map(c => c.id)).toEqual([challenge.id]);
  });

  it("another Owner cannot edit my Challenge", async () => {
    const me = await signInAsOwner();
    const other = await signInAsOwner();
    const { id: winnieId } = await createWinnie(me);
    const challenge = await createChallenge(me, winnieId, { game: "Hollow Knight" });

    const rejected = await patchChallenge(other, challenge.id, { game: "Celeste" });

    expect(rejected.status).toBe(403);
    // Lowercase and without a full stop, unlike the other Challenge routes.
    expect(await rejected.text()).toContain("Not your challenge");
    expect((await readChallenges(me, winnieId))[0]?.game).toBe("Hollow Knight");
  });

  it("another Owner cannot delete my Challenge", async () => {
    const me = await signInAsOwner();
    const other = await signInAsOwner();
    const { id: winnieId } = await createWinnie(me);
    const challenge = await createChallenge(me, winnieId, { game: "Hollow Knight" });

    const rejected = await deleteChallenge(other, challenge.id);

    expect(rejected.status).toBe(403);
    expect(await rejected.text()).toContain("Not your Challenge.");
    expect((await readChallenges(me, winnieId)).map(c => c.id)).toEqual([challenge.id]);
  });

  it("another Owner cannot duplicate my Challenge", async () => {
    const me = await signInAsOwner();
    const other = await signInAsOwner();
    const { id: winnieId } = await createWinnie(me);
    const challenge = await createChallenge(me, winnieId, { game: "Hollow Knight" });

    const rejected = await duplicateChallenge(other, challenge.id);

    expect(rejected.status).toBe(403);
    expect(await rejected.text()).toContain("Not your Challenge.");
    expect((await readChallenges(me, winnieId)).map(c => c.id)).toEqual([challenge.id]);
  });
});
