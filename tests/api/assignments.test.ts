import type { SignedInOwner } from "../support/owner";
import { afterAll, describe, expect, it } from "vitest";
import { createTestDb } from "../support/db";
import { signInAsOwner } from "../support/owner";
import { api } from "./api";
import { addPlayer, deletePlayer, expectError, expectValidationError, giveUp, patchChallenge, patchPlayer, postAssign, putOn, readWinnie, setCount, storedWinners, winnieTimer, winnieWith } from "./helpers";

// Players on Challenges (#683, spec #481): the Owner puts a Player on an Open Challenge or back on the Bench, one
// Challenge at a time. A Won sends the Challenge's Players back to the Bench and records who won it; an un-win moves
// nobody and forgets that record.

const { pool, db } = createTestDb();
afterAll(() => pool.end());

/**
 * A Winnie with Players on and three Open Challenges, and two Players on its Bench.
 * @param owner the Owner
 * @returns the Winnie, its Challenges and its Players
 */
async function teamWinnie(owner: SignedInOwner) {
  const { winnie, challenges } = await winnieWith(owner, [
    { game: "Elden Ring" },
    { game: "Celeste" },
    { game: "Super Mario 64", target: 3 },
  ], "Team night");
  const chris = await addPlayer(owner, winnie.id, "Chris");
  const lars = await addPlayer(owner, winnie.id, "Lars");
  return { winnie, challenges, chris, lars };
}

describe("putting a Player on a Challenge", () => {
  it("puts the Player on an Open Challenge: the answer and the read list them there", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [elden], lars } = await teamWinnie(owner);

    const assignments = await putOn(owner, winnie.id, lars.id, elden.id);

    expect(assignments).toEqual([
      { challengeId: elden.id, playerId: lars.id },
    ]);
    expect((await readWinnie(owner, winnie.id)).assignments).toEqual(assignments);
  });

  it("puts the Player back on the Bench", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [elden], lars } = await teamWinnie(owner);
    await putOn(owner, winnie.id, lars.id, elden.id);

    expect(await putOn(owner, winnie.id, lars.id, "bench")).toEqual([]);
    expect((await readWinnie(owner, winnie.id)).assignments).toEqual([]);
  });

  it("a second Challenge moves the Player there: they are never in two places", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [elden, celeste], lars } = await teamWinnie(owner);
    await putOn(owner, winnie.id, lars.id, elden.id);

    expect(await putOn(owner, winnie.id, lars.id, celeste.id)).toEqual([
      { challengeId: celeste.id, playerId: lars.id },
    ]);
  });

  it("lists a Challenge's Players in the order they were put on, and one put on where they stand keeps their place", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [elden, celeste], chris, lars } = await teamWinnie(owner);
    await putOn(owner, winnie.id, lars.id, elden.id);
    await putOn(owner, winnie.id, chris.id, elden.id);

    expect(await putOn(owner, winnie.id, lars.id, elden.id)).toEqual([
      { challengeId: elden.id, playerId: lars.id },
      { challengeId: elden.id, playerId: chris.id },
    ]);
    // Moved away and back, Lars is the newest on Elden Ring
    await putOn(owner, winnie.id, lars.id, celeste.id);
    expect(await putOn(owner, winnie.id, lars.id, elden.id)).toEqual([
      { challengeId: elden.id, playerId: chris.id },
      { challengeId: elden.id, playerId: lars.id },
    ]);
  });

  it("takes Players while Players is off too: the switch hides who plays what and keeps it", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [elden], lars } = await teamWinnie(owner);
    await api(`/api/winnies/${winnie.id}`, {
      as: owner,
      method: "PATCH",
      json: { playersOn: false },
    });

    expect(await putOn(owner, winnie.id, lars.id, elden.id)).toHaveLength(1);
  });

  it("refuses a Won Challenge and leaves the Player where they stand", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [elden, celeste], lars } = await teamWinnie(owner);
    await putOn(owner, winnie.id, lars.id, elden.id);
    expect((await patchChallenge(owner, celeste.id, { status: "won" })).status).toBe(200);

    await expectError(await postAssign(owner, winnie.id, { player: lars.id, target: celeste.id }), 409, "challenge-won");

    expect((await readWinnie(owner, winnie.id)).assignments).toEqual([
      { challengeId: elden.id, playerId: lars.id },
    ]);
  });

  it("refuses a Challenge of another Winnie and a Player of another Winnie", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [elden], lars } = await teamWinnie(owner);
    const other = await teamWinnie(owner);

    await expectError(await postAssign(owner, winnie.id, { player: lars.id, target: other.challenges[0].id }), 404, "challenge-not-found");
    await expectError(await postAssign(owner, winnie.id, { player: other.lars.id, target: elden.id }), 404, "player-not-found");
    expect((await readWinnie(owner, winnie.id)).assignments).toEqual([]);
    expect((await readWinnie(owner, other.winnie.id)).assignments).toEqual([]);
  });

  it("refuses a target that is neither a Challenge nor the Bench, and a Player that is no id", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [elden], lars } = await teamWinnie(owner);

    await expectValidationError(await postAssign(owner, winnie.id, { player: lars.id, target: "sofa" }), "target", "invalid");
    await expectValidationError(await postAssign(owner, winnie.id, { player: "lars", target: elden.id }), "player", "invalid");
  });
});

describe("taking Players off", () => {
  it("removing a Player takes them off their Challenge", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [elden], chris, lars } = await teamWinnie(owner);
    await putOn(owner, winnie.id, lars.id, elden.id);
    await putOn(owner, winnie.id, chris.id, elden.id);

    expect((await deletePlayer(owner, winnie.id, lars.id)).status).toBe(200);

    expect((await readWinnie(owner, winnie.id)).assignments).toEqual([
      { challengeId: elden.id, playerId: chris.id },
    ]);
  });

  it("deleting a Challenge sends its Players back to the Bench", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [elden], lars } = await teamWinnie(owner);
    await putOn(owner, winnie.id, lars.id, elden.id);

    expect((await api(`/api/challenges/${elden.id}`, { as: owner, method: "DELETE" })).status).toBe(200);

    expect((await readWinnie(owner, winnie.id)).assignments).toEqual([]);
  });
});

describe("a Won", () => {
  it("sends the Challenge's Players back to the Bench and records them as its winners", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [elden, celeste], chris, lars } = await teamWinnie(owner);
    await putOn(owner, winnie.id, lars.id, elden.id);
    await putOn(owner, winnie.id, chris.id, elden.id);
    const steffi = await addPlayer(owner, winnie.id, "Steffi");
    await putOn(owner, winnie.id, steffi.id, celeste.id);

    expect((await patchChallenge(owner, elden.id, { status: "won" })).status).toBe(200);

    expect((await readWinnie(owner, winnie.id)).assignments).toEqual([
      { challengeId: celeste.id, playerId: steffi.id },
    ]);
    expect(await storedWinners(db, elden.id)).toEqual([
      { playerId: chris.id, name: "Chris" },
      { playerId: lars.id, name: "Lars" },
    ]);
  });

  it("by the Counter reaching its Target does the same", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [, , mario], lars } = await teamWinnie(owner);
    await putOn(owner, winnie.id, lars.id, mario.id);

    expect((await setCount(owner, mario.id, 3)).status).toBe(200);

    expect((await readWinnie(owner, winnie.id)).assignments).toEqual([]);
    expect(await storedWinners(db, mario.id)).toEqual([
      { playerId: lars.id, name: "Lars" },
    ]);
  });

  it("of a Challenge nobody was on records nobody", async () => {
    const owner = await signInAsOwner();
    const { challenges: [elden] } = await teamWinnie(owner);

    expect((await patchChallenge(owner, elden.id, { status: "won" })).status).toBe(200);

    expect(await storedWinners(db, elden.id)).toEqual([]);
  });

  it("keeps a removed Player's name in the record, and a rename changes nothing there", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [elden], chris, lars } = await teamWinnie(owner);
    await putOn(owner, winnie.id, lars.id, elden.id);
    await putOn(owner, winnie.id, chris.id, elden.id);
    expect((await patchChallenge(owner, elden.id, { status: "won" })).status).toBe(200);

    expect((await deletePlayer(owner, winnie.id, lars.id)).status).toBe(200);
    expect((await patchPlayer(owner, winnie.id, chris.id, { name: "Big Chris" })).status).toBe(200);

    expect(await storedWinners(db, elden.id)).toEqual([
      { playerId: chris.id, name: "Chris" },
      { playerId: null, name: "Lars" },
    ]);
  });
});

describe("an un-win", () => {
  it("moves nobody and forgets who won it; a new Won records anew", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [elden, celeste], chris, lars } = await teamWinnie(owner);
    await putOn(owner, winnie.id, lars.id, elden.id);
    expect((await patchChallenge(owner, elden.id, { status: "won" })).status).toBe(200);
    // Lars plays on elsewhere meanwhile
    await putOn(owner, winnie.id, lars.id, celeste.id);

    expect((await patchChallenge(owner, elden.id, { status: "active" })).status).toBe(200);

    expect((await readWinnie(owner, winnie.id)).assignments).toEqual([
      { challengeId: celeste.id, playerId: lars.id },
    ]);
    expect(await storedWinners(db, elden.id)).toEqual([]);

    await putOn(owner, winnie.id, chris.id, elden.id);
    expect((await patchChallenge(owner, elden.id, { status: "won" })).status).toBe(200);
    expect(await storedWinners(db, elden.id)).toEqual([
      { playerId: chris.id, name: "Chris" },
    ]);
  });
});

describe("only the Owner", () => {
  it("refuses another Owner and anyone signed out, and nobody moves", async () => {
    const owner = await signInAsOwner();
    const stranger = await signInAsOwner();
    const { winnie, challenges: [elden], lars } = await teamWinnie(owner);

    await expectError(await postAssign(stranger, winnie.id, { player: lars.id, target: elden.id }), 403, "not-your-winnie");
    await expectError(await postAssign(undefined, winnie.id, { player: lars.id, target: elden.id }), 401, "not-signed-in");

    expect((await readWinnie(owner, winnie.id)).assignments).toEqual([]);
  });

  it("refuses a Given up Winnie until it is picked up again, as every write to its run", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [elden], lars } = await teamWinnie(owner);
    expect((await winnieTimer(owner, winnie.id, "start")).status).toBe(200);
    expect((await giveUp(owner, winnie.id)).status).toBe(200);

    await expectError(await postAssign(owner, winnie.id, { player: lars.id, target: elden.id }), 409, "winnie-given-up");

    expect((await readWinnie(owner, winnie.id)).assignments).toEqual([]);
  });
});

describe("a Copy", () => {
  it("duplicate carries the team, everybody on the Bench", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [elden], lars } = await teamWinnie(owner);
    await putOn(owner, winnie.id, lars.id, elden.id);

    const copy = await (await api(`/api/winnies/${winnie.id}/duplicate`, { as: owner, method: "POST" })).json();

    const read = await readWinnie(owner, copy.id);
    expect(read.players.map(p => p.name)).toEqual(["Chris", "Lars"]);
    expect(read.assignments).toEqual([]);
  });
});
