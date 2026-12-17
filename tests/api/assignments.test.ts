import type { SignedInOwner } from "../support/owner";
import { afterAll, describe, expect, it } from "vitest";
import { createTestDb } from "../support/db";
import { signInAsOwner } from "../support/owner";
import { api } from "./api";
import { addPlayer, assignAnswer, createChallenge, deletePlayer, expectError, expectValidationError, giveUp, patchChallenge, patchPlayer, postAssign, putOn, readWinnie, setCount, storedWinners, teamWinnie, winnieTimer, winnieWith } from "./helpers";

// Players on Challenges (#683, spec #481): the Owner puts a Player on an Open Challenge or back on the Bench, one
// Challenge at a time, or on several at once while the Winnie allows it (#684), and marks a Challenge All. A Won sends
// the Challenge's Players back to the Bench, ends its All and records who won it; an un-win puts them, or its All, back
// where the Winnie's rules let them (#856) and forgets that record.

const { pool, db } = createTestDb();
afterAll(() => pool.end());

/**
 * Sets the Winnie's switches through its update.
 * @param owner the Owner
 * @param winnieId the Winnie
 * @param switches the switches to set, either or both
 * @param switches.playersOn Players
 * @param switches.severalAtOnce "A Player can be on several Challenges at once"
 * @returns the raw response
 */
function setSwitch(owner: SignedInOwner, winnieId: string, switches: { playersOn?: boolean; severalAtOnce?: boolean }): Promise<Response> {
  return api(`/api/winnies/${winnieId}`, { as: owner, method: "PATCH", json: switches });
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
    await setSwitch(owner, winnie.id, { playersOn: false });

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

describe("with \"several at once\" on (#684)", () => {
  /**
   * The team Winnie with "several at once" switched on.
   * @param owner the Owner
   * @returns the Winnie, its Challenges and its Players
   */
  async function severalWinnie(owner: SignedInOwner) {
    const team = await teamWinnie(owner);
    expect((await setSwitch(owner, team.winnie.id, { severalAtOnce: true })).status).toBe(200);
    return team;
  }

  it("putting a Player on another Challenge adds them there: they stay where they were", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [elden, celeste], lars } = await severalWinnie(owner);
    await putOn(owner, winnie.id, lars.id, elden.id);

    expect(await putOn(owner, winnie.id, lars.id, celeste.id, { mode: "add" })).toEqual([
      { challengeId: elden.id, playerId: lars.id },
      { challengeId: celeste.id, playerId: lars.id },
    ]);
    // Put on where they stand already, they keep their place
    expect(await putOn(owner, winnie.id, lars.id, elden.id, { mode: "add" })).toEqual([
      { challengeId: elden.id, playerId: lars.id },
      { challengeId: celeste.id, playerId: lars.id },
    ]);
  });

  it("a move from one Challenge to another takes the Player off the one they left alone", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [elden, celeste, mario], lars } = await severalWinnie(owner);
    await putOn(owner, winnie.id, lars.id, elden.id);
    await putOn(owner, winnie.id, lars.id, celeste.id);

    expect(await putOn(owner, winnie.id, lars.id, mario.id, { mode: "move", from: elden.id })).toEqual([
      { challengeId: celeste.id, playerId: lars.id },
      { challengeId: mario.id, playerId: lars.id },
    ]);
    // Moved onto a Challenge they stand on already, they are there once
    expect(await putOn(owner, winnie.id, lars.id, mario.id, { mode: "move", from: celeste.id })).toEqual([
      { challengeId: mario.id, playerId: lars.id },
    ]);
  });

  it("taking a Player off one Challenge leaves the others; off the last one they are on the Bench", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [elden, celeste], lars } = await severalWinnie(owner);
    await putOn(owner, winnie.id, lars.id, elden.id);
    await putOn(owner, winnie.id, lars.id, celeste.id);

    expect(await putOn(owner, winnie.id, lars.id, elden.id, { mode: "remove" })).toEqual([
      { challengeId: celeste.id, playerId: lars.id },
    ]);
    expect(await putOn(owner, winnie.id, lars.id, celeste.id, { mode: "remove" })).toEqual([]);
  });

  it("the Bench takes the Player off every Challenge", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [elden, celeste], chris, lars } = await severalWinnie(owner);
    await putOn(owner, winnie.id, lars.id, elden.id);
    await putOn(owner, winnie.id, lars.id, celeste.id);
    await putOn(owner, winnie.id, chris.id, celeste.id);

    expect(await putOn(owner, winnie.id, lars.id, "bench")).toEqual([
      { challengeId: celeste.id, playerId: chris.id },
    ]);
  });

  it("switching it off moves nobody, All included; from then on putting a Player on a Challenge takes them off the others", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [elden, celeste, mario], lars } = await severalWinnie(owner);
    const hades = await createChallenge(owner, winnie.id, { game: "Hades" });
    const cuphead = await createChallenge(owner, winnie.id, { game: "Cuphead" });
    await putOn(owner, winnie.id, lars.id, elden.id);
    await putOn(owner, winnie.id, lars.id, celeste.id);
    await putOn(owner, winnie.id, "all", hades.id);
    await putOn(owner, winnie.id, "all", cuphead.id);

    expect((await setSwitch(owner, winnie.id, { severalAtOnce: false })).status).toBe(200);

    const read = await readWinnie(owner, winnie.id);
    expect(read.assignments).toEqual([
      { challengeId: elden.id, playerId: lars.id },
      { challengeId: celeste.id, playerId: lars.id },
    ]);
    expect(read.challenges.filter(c => c.allPlayers).map(c => c.id)).toEqual([hades.id, cuphead.id]);
    expect(await putOn(owner, winnie.id, lars.id, mario.id, { mode: "add" })).toEqual([
      { challengeId: mario.id, playerId: lars.id },
    ]);
  });

  it("refuses a move without the Challenge it leaves, and taking a Player off the Bench", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [elden], lars } = await severalWinnie(owner);

    await expectValidationError(await postAssign(owner, winnie.id, { player: lars.id, target: elden.id, mode: "move" }), "from", "invalid");
    await expectValidationError(await postAssign(owner, winnie.id, { player: lars.id, target: "bench", mode: "remove" }), "target", "invalid");
    await expectValidationError(await postAssign(owner, winnie.id, { player: lars.id, target: elden.id, mode: "swap" }), "mode", "invalid");
  });
});

describe("all (#684)", () => {
  /**
   * The Challenges the Winnie's read marks All.
   * @param owner the Owner
   * @param winnieId the Winnie
   * @returns their ids, in the list's order
   */
  async function allOnRead(owner: SignedInOwner, winnieId: string): Promise<string[]> {
    return (await readWinnie(owner, winnieId)).challenges.filter(c => c.allPlayers).map(c => c.id);
  }

  it("goes on several Challenges at once with \"several at once\", and the read marks them", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [elden, celeste] } = await teamWinnie(owner);
    expect((await setSwitch(owner, winnie.id, { severalAtOnce: true })).status).toBe(200);

    expect((await assignAnswer(owner, winnie.id, "all", elden.id)).all).toEqual([elden.id]);
    expect(await assignAnswer(owner, winnie.id, "all", celeste.id)).toEqual({
      assignments: [],
      all: [elden.id, celeste.id],
    });

    expect(await allOnRead(owner, winnie.id)).toEqual([elden.id, celeste.id]);
  });

  it("without \"several at once\" puts every Player on its Challenge: off every other Challenge, and All off every other one (#798)", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [elden, celeste, mario], chris, lars } = await teamWinnie(owner);
    await putOn(owner, winnie.id, "all", elden.id);
    await putOn(owner, winnie.id, lars.id, celeste.id);
    await putOn(owner, winnie.id, chris.id, mario.id);

    expect(await assignAnswer(owner, winnie.id, "all", celeste.id)).toEqual({
      assignments: [],
      all: [celeste.id],
    });

    const read = await readWinnie(owner, winnie.id);
    expect(read.assignments).toEqual([]);
    expect(read.challenges.filter(c => c.allPlayers).map(c => c.id)).toEqual([celeste.id]);
  });

  it("without \"several at once\" a move puts it on the one Challenge too (#798)", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [elden, celeste, mario], lars } = await teamWinnie(owner);
    await putOn(owner, winnie.id, "all", elden.id);
    await putOn(owner, winnie.id, lars.id, mario.id);
    await putOn(owner, winnie.id, "all", celeste.id);

    expect(await assignAnswer(owner, winnie.id, "all", mario.id, { mode: "move", from: celeste.id })).toEqual({
      assignments: [],
      all: [mario.id],
    });
  });

  it("takes nobody off the Bench or another Challenge, and sends the Challenge's own Players to the Bench unless they stand elsewhere", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [elden, celeste], chris, lars } = await teamWinnie(owner);
    expect((await setSwitch(owner, winnie.id, { severalAtOnce: true })).status).toBe(200);
    await putOn(owner, winnie.id, lars.id, elden.id);
    await putOn(owner, winnie.id, lars.id, celeste.id);
    await putOn(owner, winnie.id, chris.id, elden.id);
    const steffi = await addPlayer(owner, winnie.id, "Steffi");
    await putOn(owner, winnie.id, steffi.id, celeste.id);

    expect(await assignAnswer(owner, winnie.id, "all", elden.id)).toEqual({
      assignments: [
        { challengeId: celeste.id, playerId: lars.id },
        { challengeId: celeste.id, playerId: steffi.id },
      ],
      all: [elden.id],
    });
  });

  it("with \"several at once\" a single Player put on a Challenge with All ends All there alone", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [elden, celeste], lars } = await teamWinnie(owner);
    expect((await setSwitch(owner, winnie.id, { severalAtOnce: true })).status).toBe(200);
    await putOn(owner, winnie.id, "all", elden.id);
    await putOn(owner, winnie.id, "all", celeste.id);

    expect(await assignAnswer(owner, winnie.id, lars.id, elden.id)).toEqual({
      assignments: [
        { challengeId: elden.id, playerId: lars.id },
      ],
      all: [celeste.id],
    });
  });

  it("without \"several at once\" a single Player put on another Challenge takes All off: the others are on the Bench (#798)", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [elden, celeste], lars } = await teamWinnie(owner);
    await putOn(owner, winnie.id, "all", elden.id);

    expect(await assignAnswer(owner, winnie.id, lars.id, celeste.id)).toEqual({
      assignments: [
        { challengeId: celeste.id, playerId: lars.id },
      ],
      all: [],
    });
    expect(await allOnRead(owner, winnie.id)).toEqual([]);
  });

  it("without \"several at once\" a single Player takes off every All that \"several at once\" left, and nobody else moves (#798)", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [elden, celeste, mario], chris, lars } = await teamWinnie(owner);
    expect((await setSwitch(owner, winnie.id, { severalAtOnce: true })).status).toBe(200);
    await putOn(owner, winnie.id, "all", elden.id);
    await putOn(owner, winnie.id, "all", celeste.id);
    await putOn(owner, winnie.id, chris.id, mario.id);
    expect((await setSwitch(owner, winnie.id, { severalAtOnce: false })).status).toBe(200);

    expect(await assignAnswer(owner, winnie.id, lars.id, mario.id)).toEqual({
      assignments: [
        { challengeId: mario.id, playerId: chris.id },
        { challengeId: mario.id, playerId: lars.id },
      ],
      all: [],
    });
  });

  it("is refused on a Winnie without Players, with \"several at once\" or without (#798)", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [elden, celeste] } = await winnieWith(owner, [
      { game: "Elden Ring" },
      { game: "Celeste" },
    ], "Solo night");
    expect((await setSwitch(owner, winnie.id, { playersOn: true })).status).toBe(200);

    await expectError(await postAssign(owner, winnie.id, { player: "all", target: elden.id }), 409, "no-players");
    expect((await setSwitch(owner, winnie.id, { severalAtOnce: true })).status).toBe(200);
    await expectError(await postAssign(owner, winnie.id, {
      player: "all",
      target: celeste.id,
      mode: "move",
      from: elden.id,
    }), 409, "no-players");

    expect(await allOnRead(owner, winnie.id)).toEqual([]);
  });

  it("with \"several at once\" moves from one Challenge to another, comes off one, and the Bench takes it off every Challenge", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [elden, celeste, mario] } = await teamWinnie(owner);
    expect((await setSwitch(owner, winnie.id, { severalAtOnce: true })).status).toBe(200);
    await putOn(owner, winnie.id, "all", elden.id);
    await putOn(owner, winnie.id, "all", celeste.id);

    expect((await assignAnswer(owner, winnie.id, "all", mario.id, { mode: "move", from: elden.id })).all).toEqual([celeste.id, mario.id]);
    expect((await assignAnswer(owner, winnie.id, "all", celeste.id, { mode: "remove" })).all).toEqual([mario.id]);
    await putOn(owner, winnie.id, "all", elden.id);
    expect((await assignAnswer(owner, winnie.id, "all", "bench")).all).toEqual([]);

    expect(await allOnRead(owner, winnie.id)).toEqual([]);
  });

  it("is refused on a Won Challenge", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [elden] } = await teamWinnie(owner);
    expect((await patchChallenge(owner, elden.id, { status: "won" })).status).toBe(200);

    await expectError(await postAssign(owner, winnie.id, { player: "all", target: elden.id }), 409, "challenge-won");

    expect(await allOnRead(owner, winnie.id)).toEqual([]);
  });

  it("a Won ends it and records every Player the Winnie has as its winners; All elsewhere stays, and an un-win puts it back", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [elden, celeste, mario], chris, lars } = await teamWinnie(owner);
    expect((await setSwitch(owner, winnie.id, { severalAtOnce: true })).status).toBe(200);
    // On another Challenge meanwhile: still one of the winners
    await putOn(owner, winnie.id, lars.id, mario.id);
    await putOn(owner, winnie.id, "all", elden.id);
    await putOn(owner, winnie.id, "all", celeste.id);

    const won = await patchChallenge(owner, elden.id, { status: "won" });

    expect(won.status).toBe(200);
    expect((await won.json()).allPlayers).toBe(false);
    expect(await allOnRead(owner, winnie.id)).toEqual([celeste.id]);
    expect((await readWinnie(owner, winnie.id)).assignments).toEqual([
      { challengeId: mario.id, playerId: lars.id },
    ]);
    expect(await storedWinners(db, elden.id)).toEqual([
      { playerId: chris.id, name: "Chris" },
      { playerId: lars.id, name: "Lars" },
    ]);
    // An un-win puts it back, and nobody moves (#856)
    const unwon = await patchChallenge(owner, elden.id, { status: "active" });
    expect(unwon.status).toBe(200);
    expect((await unwon.json()).allPlayers).toBe(true);
    expect(await allOnRead(owner, winnie.id)).toEqual([elden.id, celeste.id]);
    expect((await readWinnie(owner, winnie.id)).assignments).toEqual([
      { challengeId: mario.id, playerId: lars.id },
    ]);
  });

  it("without \"several at once\" an un-win puts it back while the whole team stands on the Bench (#856)", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [elden, , mario] } = await teamWinnie(owner);
    await putOn(owner, winnie.id, "all", elden.id);
    expect((await patchChallenge(owner, elden.id, { status: "won" })).status).toBe(200);
    await putOn(owner, winnie.id, "all", mario.id);
    expect((await setCount(owner, mario.id, 3)).status).toBe(200);

    // By the Counter too, whose answer carries it
    const lowered = await setCount(owner, mario.id, 2);
    expect(lowered.status).toBe(200);
    expect((await lowered.json()).allPlayers).toBe(true);

    expect(await allOnRead(owner, winnie.id)).toEqual([mario.id]);
    expect((await readWinnie(owner, winnie.id)).assignments).toEqual([]);
  });

  it("without \"several at once\" an un-win leaves it off while a Player plays another Challenge, or another has All (#856)", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [elden, celeste, mario], lars } = await teamWinnie(owner);
    await putOn(owner, winnie.id, "all", elden.id);
    expect((await patchChallenge(owner, elden.id, { status: "won" })).status).toBe(200);
    await putOn(owner, winnie.id, "all", celeste.id);
    expect((await patchChallenge(owner, celeste.id, { status: "won" })).status).toBe(200);
    await putOn(owner, winnie.id, lars.id, mario.id);

    expect((await patchChallenge(owner, elden.id, { status: "active" })).status).toBe(200);

    expect(await allOnRead(owner, winnie.id)).toEqual([]);
    expect((await readWinnie(owner, winnie.id)).assignments).toEqual([
      { challengeId: mario.id, playerId: lars.id },
    ]);

    await putOn(owner, winnie.id, "all", mario.id);
    expect((await patchChallenge(owner, celeste.id, { status: "active" })).status).toBe(200);

    expect(await allOnRead(owner, winnie.id)).toEqual([mario.id]);
  });

  it("a Duplicate carries no All", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [elden] } = await teamWinnie(owner);
    await putOn(owner, winnie.id, "all", elden.id);

    const copy = await (await api(`/api/winnies/${winnie.id}/duplicate`, { as: owner, method: "POST" })).json();

    expect(await allOnRead(owner, copy.id)).toEqual([]);
  });

  it("is refused for another Owner and on a Given up Winnie", async () => {
    const owner = await signInAsOwner();
    const stranger = await signInAsOwner();
    const { winnie, challenges: [elden] } = await teamWinnie(owner);

    await expectError(await postAssign(stranger, winnie.id, { player: "all", target: elden.id }), 403, "not-your-winnie");
    expect((await winnieTimer(owner, winnie.id, "start")).status).toBe(200);
    expect((await giveUp(owner, winnie.id)).status).toBe(200);
    await expectError(await postAssign(owner, winnie.id, { player: "all", target: elden.id }), 409, "winnie-given-up");

    expect(await allOnRead(owner, winnie.id)).toEqual([]);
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

describe("an un-win (#856)", () => {
  it("by the Win toggle puts back the Winners who stand on the Bench, in the record's order and under their names now, and forgets who won it", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [elden, celeste], chris, lars } = await teamWinnie(owner);
    const steffi = await addPlayer(owner, winnie.id, "Steffi");
    const mo = await addPlayer(owner, winnie.id, "Mo");
    for (const player of [lars, chris, steffi, mo])
      await putOn(owner, winnie.id, player.id, elden.id);
    expect((await patchChallenge(owner, elden.id, { status: "won" })).status).toBe(200);
    // Meanwhile Steffi plays another Challenge, Mo leaves the team and Chris is renamed
    await putOn(owner, winnie.id, steffi.id, celeste.id);
    expect((await deletePlayer(owner, winnie.id, mo.id)).status).toBe(200);
    expect((await patchPlayer(owner, winnie.id, chris.id, { name: "Big Chris" })).status).toBe(200);

    expect((await patchChallenge(owner, elden.id, { status: "active" })).status).toBe(200);

    const read = await readWinnie(owner, winnie.id);
    expect(read.assignments).toEqual([
      { challengeId: celeste.id, playerId: steffi.id },
      { challengeId: elden.id, playerId: lars.id },
      { challengeId: elden.id, playerId: chris.id },
    ]);
    expect(read.players.find(p => p.id === chris.id)?.name).toBe("Big Chris");
    expect(await storedWinners(db, elden.id)).toEqual([]);
  });

  it("leaves a Winner who plays another Challenge now where they are; a new Won records anew", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [elden, celeste], chris, lars } = await teamWinnie(owner);
    await putOn(owner, winnie.id, lars.id, elden.id);
    expect((await patchChallenge(owner, elden.id, { status: "won" })).status).toBe(200);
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

  it("with \"several at once\" puts every Winner back, also one who plays another Challenge now", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [elden, celeste], chris, lars } = await teamWinnie(owner);
    expect((await setSwitch(owner, winnie.id, { severalAtOnce: true })).status).toBe(200);
    await putOn(owner, winnie.id, lars.id, elden.id);
    await putOn(owner, winnie.id, chris.id, elden.id);
    await putOn(owner, winnie.id, lars.id, celeste.id);
    expect((await patchChallenge(owner, elden.id, { status: "won" })).status).toBe(200);

    expect((await patchChallenge(owner, elden.id, { status: "active" })).status).toBe(200);

    expect((await readWinnie(owner, winnie.id)).assignments).toEqual([
      { challengeId: celeste.id, playerId: lars.id },
      { challengeId: elden.id, playerId: lars.id },
      { challengeId: elden.id, playerId: chris.id },
    ]);
  });

  it("by the Counter dropping below its Target puts them back too", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [, , mario], chris, lars } = await teamWinnie(owner);
    await putOn(owner, winnie.id, lars.id, mario.id);
    await putOn(owner, winnie.id, chris.id, mario.id);
    expect((await setCount(owner, mario.id, 3)).status).toBe(200);

    expect((await setCount(owner, mario.id, 2)).status).toBe(200);

    expect((await readWinnie(owner, winnie.id)).assignments).toEqual([
      { challengeId: mario.id, playerId: lars.id },
      { challengeId: mario.id, playerId: chris.id },
    ]);
    expect(await storedWinners(db, mario.id)).toEqual([]);
  });

  it("by a Target over the count puts them back too, from the Counter and from the Challenge's edit", async () => {
    const owner = await signInAsOwner();
    const { winnie, challenges: [elden, , mario], lars, chris } = await teamWinnie(owner);
    await putOn(owner, winnie.id, lars.id, mario.id);
    expect((await setCount(owner, mario.id, 3)).status).toBe(200);
    await putOn(owner, winnie.id, chris.id, elden.id);
    expect((await patchChallenge(owner, elden.id, { target: 1 })).status).toBe(200);
    expect((await setCount(owner, elden.id, 1)).status).toBe(200);

    const raised = await api(`/api/challenges/${mario.id}/counter`, {
      as: owner,
      method: "PATCH",
      json: { op: "target", target: 5 },
    });
    expect(raised.status).toBe(200);
    expect((await patchChallenge(owner, elden.id, { target: 4 })).status).toBe(200);

    expect((await readWinnie(owner, winnie.id)).assignments).toEqual([
      { challengeId: mario.id, playerId: lars.id },
      { challengeId: elden.id, playerId: chris.id },
    ]);
    expect(await storedWinners(db, mario.id)).toEqual([]);
    expect(await storedWinners(db, elden.id)).toEqual([]);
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
