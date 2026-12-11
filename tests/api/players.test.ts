import type { SignedInOwner } from "../support/owner";
import { describe, expect, it } from "vitest";
import { signInAsOwner } from "../support/owner";
import { copyApiPath } from "../support/share-address";
import { api } from "./api";
import { addPlayer, createWinnie, deletePlayer, expectError, expectValidationError, giveUp, patchPlayer, postPlayer, postWinnie, readWinnie, winnieTimer, winnieWith } from "./helpers";

// Players (#682, spec #481): the Players switch of the Winnie settings, and the Bench's team, added, renamed and removed
// by the Owner alone.

function updateWinnie(owner: SignedInOwner, winnieId: string, body: unknown): Promise<Response> {
  return api(`/api/winnies/${winnieId}`, { as: owner, method: "PATCH", json: body });
}

// A Winnie whose Total Timer ran and that was then given up (spec #165), with one Player on its team.
async function givenUpWithPlayer(owner: SignedInOwner) {
  const { winnie } = await winnieWith(owner, [
    { game: "Elden Ring" },
  ]);
  const chris = await addPlayer(owner, winnie.id, "Chris");
  expect((await winnieTimer(owner, winnie.id, "start")).status).toBe(200);
  expect((await giveUp(owner, winnie.id)).status).toBe(200);
  return { winnie, chris };
}

describe("the Players switch", () => {
  it("is off on a Winnie created without it", async () => {
    const owner = await signInAsOwner();

    const created = await (await postWinnie(owner, { name: "Solo" })).json();

    expect(created.playersOn).toBe(false);
    expect(await readWinnie(owner, created.id)).toMatchObject({ playersOn: false, players: [] });
  });

  it("is on from the start when Create sends it on", async () => {
    const owner = await signInAsOwner();

    const created = await postWinnie(owner, { name: "Team night", playersOn: true });

    expect(created.status).toBe(200);
    const winnie = await created.json();
    expect(winnie.playersOn).toBe(true);
    expect((await readWinnie(owner, winnie.id)).playersOn).toBe(true);
  });

  it("turns on and off alone through the Winnie settings, and the name and Track losses stay", async () => {
    const owner = await signInAsOwner();
    const winnie = await (await postWinnie(owner, { name: "Keep me", trackLosses: true })).json();

    const on = await updateWinnie(owner, winnie.id, { playersOn: true });

    expect(on.status).toBe(200);
    expect(await readWinnie(owner, winnie.id)).toMatchObject({ name: "Keep me", trackLosses: true, playersOn: true });

    expect((await updateWinnie(owner, winnie.id, { playersOn: false })).status).toBe(200);
    expect(await readWinnie(owner, winnie.id)).toMatchObject({ name: "Keep me", trackLosses: true, playersOn: false });
  });

  it("a switch that is no switch is refused", async () => {
    const owner = await signInAsOwner();
    const winnie = await createWinnie(owner);

    const refused = await updateWinnie(owner, winnie.id, { playersOn: "yes" });

    expect(refused.status).toBe(422);
    expect((await refused.json()).data.fieldErrors.playersOn).toHaveLength(1);
  });

  it("switching off keeps the team, and switching on again brings it back", async () => {
    const owner = await signInAsOwner();
    const winnie = await createWinnie(owner);
    await updateWinnie(owner, winnie.id, { playersOn: true });
    await addPlayer(owner, winnie.id, "Chris");
    await addPlayer(owner, winnie.id, "Lars");

    await updateWinnie(owner, winnie.id, { playersOn: false });
    expect((await readWinnie(owner, winnie.id)).players.map(p => p.name)).toEqual(["Chris", "Lars"]);

    await updateWinnie(owner, winnie.id, { playersOn: true });
    expect((await readWinnie(owner, winnie.id)).players.map(p => p.name)).toEqual(["Chris", "Lars"]);
  });
});

describe("the switch \"A Player can be on several Challenges at once\" (#684)", () => {
  it("is off on a Winnie created without it, and on from the start when Create sends it on", async () => {
    const owner = await signInAsOwner();

    const plain = await (await postWinnie(owner, { name: "Solo", playersOn: true })).json();
    const several = await postWinnie(owner, { name: "Team night", playersOn: true, severalAtOnce: true });

    expect(plain.severalAtOnce).toBe(false);
    expect((await readWinnie(owner, plain.id)).severalAtOnce).toBe(false);
    expect(several.status).toBe(200);
    expect((await readWinnie(owner, (await several.json()).id)).severalAtOnce).toBe(true);
  });

  it("turns on and off alone through the Winnie settings, and the other settings stay", async () => {
    const owner = await signInAsOwner();
    const winnie = await (await postWinnie(owner, { name: "Keep me", trackLosses: true, playersOn: true })).json();

    expect((await updateWinnie(owner, winnie.id, { severalAtOnce: true })).status).toBe(200);
    expect(await readWinnie(owner, winnie.id)).toMatchObject({
      name: "Keep me",
      trackLosses: true,
      playersOn: true,
      severalAtOnce: true,
    });

    expect((await updateWinnie(owner, winnie.id, { severalAtOnce: false })).status).toBe(200);
    expect(await readWinnie(owner, winnie.id)).toMatchObject({
      name: "Keep me",
      trackLosses: true,
      playersOn: true,
      severalAtOnce: false,
    });
  });

  it("a switch that is no switch is refused", async () => {
    const owner = await signInAsOwner();
    const winnie = await createWinnie(owner);

    const refused = await updateWinnie(owner, winnie.id, { severalAtOnce: "yes" });

    expect(refused.status).toBe(422);
    expect((await refused.json()).data.fieldErrors.severalAtOnce).toHaveLength(1);
    expect((await readWinnie(owner, winnie.id)).severalAtOnce).toBe(false);
  });
});

describe("adding Players", () => {
  it("adds a Player with the name trimmed, their initials and the first colour, and the read lists them", async () => {
    const owner = await signInAsOwner();
    const winnie = await createWinnie(owner);

    const added = await postPlayer(owner, winnie.id, { name: "  Big Tom " });

    expect(added.status).toBe(200);
    const players = await added.json();
    expect(players).toEqual([
      {
        id: expect.any(String),
        name: "Big Tom",
        colour: 0,
        initials: "BT",
        createdAt: expect.any(String),
      },
    ]);
    expect((await readWinnie(owner, winnie.id)).players).toEqual(players);
  });

  it("lists the Players in the order they were added, each with the next colour", async () => {
    const owner = await signInAsOwner();
    const winnie = await createWinnie(owner);

    for (const name of ["Chris", "Lars", "Steffi"])
      await addPlayer(owner, winnie.id, name);

    expect((await readWinnie(owner, winnie.id)).players.map(({ name, colour }) => ({ name, colour }))).toEqual([
      { name: "Chris", colour: 0 },
      { name: "Lars", colour: 1 },
      { name: "Steffi", colour: 2 },
    ]);
  });

  it("adds them while Players is off too, as the switch hides the team and keeps it", async () => {
    const owner = await signInAsOwner();
    const winnie = await createWinnie(owner);

    expect((await postPlayer(owner, winnie.id, { name: "Chris" })).status).toBe(200);
  });

  it("takes up to 12 Players and refuses the 13th", async () => {
    const owner = await signInAsOwner();
    const winnie = await createWinnie(owner);
    for (let n = 1; n <= 12; n++)
      await addPlayer(owner, winnie.id, `Player ${n}`);

    await expectError(await postPlayer(owner, winnie.id, { name: "Thirteen" }), 409, "team-full");

    const players = (await readWinnie(owner, winnie.id)).players;
    expect(players).toHaveLength(12);
    expect(players.map(p => p.colour)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  });

  it("takes a name of 1 and of 20 characters", async () => {
    const owner = await signInAsOwner();
    const winnie = await createWinnie(owner);

    expect((await postPlayer(owner, winnie.id, { name: "M" })).status).toBe(200);
    expect((await postPlayer(owner, winnie.id, {
      name: "A".repeat(20),
    })).status).toBe(200);
  });

  it("refuses an empty name, a blank one and one of 21 characters, and adds nobody", async () => {
    const owner = await signInAsOwner();
    const winnie = await createWinnie(owner);

    await expectValidationError(await postPlayer(owner, winnie.id, { name: "" }), "name", "name-required");
    await expectValidationError(await postPlayer(owner, winnie.id, { name: "   " }), "name", "name-required");
    await expectValidationError(await postPlayer(owner, winnie.id, {
      name: "A".repeat(21),
    }), "name", "name-too-long");
    await expectValidationError(await postPlayer(owner, winnie.id, {}), "name", "invalid");

    expect((await readWinnie(owner, winnie.id)).players).toEqual([]);
  });

  it("gives a new Player the colour a removed Player freed, the lowest free one first", async () => {
    const owner = await signInAsOwner();
    const winnie = await createWinnie(owner);
    const [, lars, steffi] = [
      await addPlayer(owner, winnie.id, "Chris"),
      await addPlayer(owner, winnie.id, "Lars"),
      await addPlayer(owner, winnie.id, "Steffi"),
    ];
    await deletePlayer(owner, winnie.id, steffi.id);
    await deletePlayer(owner, winnie.id, lars.id);

    const mia = await addPlayer(owner, winnie.id, "Mia");
    const tom = await addPlayer(owner, winnie.id, "Tom");

    expect(mia.colour).toBe(1);
    expect(tom.colour).toBe(2);
  });

  it("keeps each Winnie's team apart", async () => {
    const owner = await signInAsOwner();
    const first = await createWinnie(owner, "First");
    const second = await createWinnie(owner, "Second");
    await addPlayer(owner, first.id, "Chris");

    const lars = await addPlayer(owner, second.id, "Lars");

    expect(lars.colour).toBe(0);
    expect((await readWinnie(owner, first.id)).players.map(p => p.name)).toEqual(["Chris"]);
    expect((await readWinnie(owner, second.id)).players.map(p => p.name)).toEqual(["Lars"]);
  });
});

describe("renaming a Player", () => {
  it("renames the Player, trimmed, with new initials, and keeps their colour and place", async () => {
    const owner = await signInAsOwner();
    const winnie = await createWinnie(owner);
    const chris = await addPlayer(owner, winnie.id, "Chris");
    await addPlayer(owner, winnie.id, "Lars");

    const renamed = await patchPlayer(owner, winnie.id, chris.id, { name: " Big Tom " });

    expect(renamed.status).toBe(200);
    const players = await renamed.json();
    expect(players.map(({ name, colour, initials }: { name: string; colour: number; initials: string }) => ({ name, colour, initials }))).toEqual([
      { name: "Big Tom", colour: 0, initials: "BT" },
      { name: "Lars", colour: 1, initials: "L" },
    ]);
    expect((await readWinnie(owner, winnie.id)).players).toEqual(players);
  });

  it("refuses an empty name and one of 21 characters, and keeps the old one", async () => {
    const owner = await signInAsOwner();
    const winnie = await createWinnie(owner);
    const chris = await addPlayer(owner, winnie.id, "Chris");

    await expectValidationError(await patchPlayer(owner, winnie.id, chris.id, { name: " " }), "name", "name-required");
    await expectValidationError(await patchPlayer(owner, winnie.id, chris.id, {
      name: "A".repeat(21),
    }), "name", "name-too-long");

    expect((await readWinnie(owner, winnie.id)).players.map(p => p.name)).toEqual(["Chris"]);
  });

  it("refuses a Player of another Winnie and a removed one", async () => {
    const owner = await signInAsOwner();
    const winnie = await createWinnie(owner, "First");
    const other = await createWinnie(owner, "Second");
    const lars = await addPlayer(owner, other.id, "Lars");
    const gone = await addPlayer(owner, winnie.id, "Gone");
    await deletePlayer(owner, winnie.id, gone.id);

    await expectError(await patchPlayer(owner, winnie.id, lars.id, { name: "Mine now" }), 404, "player-not-found");
    await expectError(await patchPlayer(owner, winnie.id, gone.id, { name: "Back" }), 404, "player-not-found");
    expect((await readWinnie(owner, other.id)).players.map(p => p.name)).toEqual(["Lars"]);
  });
});

describe("removing a Player", () => {
  it("removes the Player at once and answers the rest of the team", async () => {
    const owner = await signInAsOwner();
    const winnie = await createWinnie(owner);
    await addPlayer(owner, winnie.id, "Chris");
    const lars = await addPlayer(owner, winnie.id, "Lars");

    const removed = await deletePlayer(owner, winnie.id, lars.id);

    expect(removed.status).toBe(200);
    expect((await removed.json()).map((p: { name: string }) => p.name)).toEqual(["Chris"]);
    expect((await readWinnie(owner, winnie.id)).players.map(p => p.name)).toEqual(["Chris"]);
  });

  it("refuses a Player who is already gone", async () => {
    const owner = await signInAsOwner();
    const winnie = await createWinnie(owner);
    const lars = await addPlayer(owner, winnie.id, "Lars");
    await deletePlayer(owner, winnie.id, lars.id);

    await expectError(await deletePlayer(owner, winnie.id, lars.id), 404, "player-not-found");
  });
});

describe("only the Owner", () => {
  it("refuses another Owner's add, rename and remove, and the team stays as it is", async () => {
    const owner = await signInAsOwner();
    const stranger = await signInAsOwner();
    const winnie = await createWinnie(owner);
    const chris = await addPlayer(owner, winnie.id, "Chris");

    await expectError(await postPlayer(stranger, winnie.id, { name: "Intruder" }), 403, "not-your-winnie");
    await expectError(await patchPlayer(stranger, winnie.id, chris.id, { name: "Hacked" }), 403, "not-your-winnie");
    await expectError(await deletePlayer(stranger, winnie.id, chris.id), 403, "not-your-winnie");

    expect((await readWinnie(owner, winnie.id)).players.map(p => p.name)).toEqual(["Chris"]);
  });

  it("refuses anyone signed out", async () => {
    const owner = await signInAsOwner();
    const winnie = await createWinnie(owner);
    const chris = await addPlayer(owner, winnie.id, "Chris");

    await expectError(await postPlayer(undefined, winnie.id, { name: "Nobody" }), 401, "not-signed-in");
    await expectError(await patchPlayer(undefined, winnie.id, chris.id, { name: "Nobody" }), 401, "not-signed-in");
    await expectError(await deletePlayer(undefined, winnie.id, chris.id), 401, "not-signed-in");
  });
});

describe("a Given up Winnie", () => {
  it("refuses changes to its team until it is picked up again, as it refuses every write to its run", async () => {
    const owner = await signInAsOwner();
    const { winnie, chris } = await givenUpWithPlayer(owner);

    await expectError(await postPlayer(owner, winnie.id, { name: "Lars" }), 409, "winnie-given-up");
    await expectError(await patchPlayer(owner, winnie.id, chris.id, { name: "Big Tom" }), 409, "winnie-given-up");
    await expectError(await deletePlayer(owner, winnie.id, chris.id), 409, "winnie-given-up");

    expect((await readWinnie(owner, winnie.id)).players.map(p => p.name)).toEqual(["Chris"]);
  });
});

describe("the Quota", () => {
  it("counts no Player: an Owner with a full team still makes all their Winnies of the day", async () => {
    const owner = await signInAsOwner();
    const winnie = await createWinnie(owner);
    for (let n = 1; n <= 12; n++)
      await addPlayer(owner, winnie.id, `Player ${n}`);

    for (let n = 2; n <= 10; n++)
      expect((await postWinnie(owner, { name: `Winnie ${n}` })).status).toBe(200);
  });
});

describe("copies", () => {
  it("duplicate carries both switches and the team's names and colours, in their order", async () => {
    const owner = await signInAsOwner();
    const { winnie } = await winnieWith(owner, [
      { game: "Elden Ring" },
    ]);
    await updateWinnie(owner, winnie.id, { playersOn: true, severalAtOnce: true });
    const chris = await addPlayer(owner, winnie.id, "Chris");
    await addPlayer(owner, winnie.id, "Lars");
    await addPlayer(owner, winnie.id, "Big Tom");
    // A freed colour is carried as it is: Big Tom keeps the third colour
    await deletePlayer(owner, winnie.id, chris.id);

    const answer = await api(`/api/winnies/${winnie.id}/duplicate`, { as: owner, method: "POST" });

    expect(answer.status).toBe(200);
    const copy = await answer.json();
    const team = [
      { name: "Lars", colour: 1, initials: "L" },
      { name: "Big Tom", colour: 2, initials: "BT" },
    ];
    expect(copy.playersOn).toBe(true);
    expect(copy.severalAtOnce).toBe(true);
    expect(copy.players).toMatchObject(team);
    const read = await readWinnie(owner, copy.id);
    expect(read.playersOn).toBe(true);
    expect(read.severalAtOnce).toBe(true);
    expect(read.players).toMatchObject(team);
    // The Copy's Players are its own: the original's team stays as it was
    expect(read.players.map(p => p.id)).not.toContain((await readWinnie(owner, winnie.id)).players[0]!.id);
    expect((await readWinnie(owner, winnie.id)).players.map(p => p.name)).toEqual(["Lars", "Big Tom"]);
  });

  it("duplicate of a Winnie with Players off carries the switch off and the kept team", async () => {
    const owner = await signInAsOwner();
    const { winnie } = await winnieWith(owner, [
      { game: "Elden Ring" },
    ]);
    await addPlayer(owner, winnie.id, "Chris");

    const copy = await (await api(`/api/winnies/${winnie.id}/duplicate`, { as: owner, method: "POST" })).json();

    expect(await readWinnie(owner, copy.id)).toMatchObject({
      playersOn: false,
      players: [
        { name: "Chris", colour: 0 },
      ],
    });
  });

  it("play this myself! sets both switches off and carries nobody", async () => {
    const owner = await signInAsOwner();
    const viewer = await signInAsOwner();
    const { winnie } = await winnieWith(owner, [
      { game: "Elden Ring" },
    ]);
    await updateWinnie(owner, winnie.id, { playersOn: true, severalAtOnce: true });
    await addPlayer(owner, winnie.id, "Chris");

    const answer = await api(copyApiPath(winnie), {
      as: viewer,
      method: "POST",
      json: { name: "Mine" },
    });

    expect(answer.status).toBe(200);
    const copy = await answer.json();
    expect(copy).toMatchObject({ playersOn: false, severalAtOnce: false, players: [] });
    expect(await readWinnie(viewer, copy.id)).toMatchObject({ playersOn: false, severalAtOnce: false, players: [] });
  });
});
