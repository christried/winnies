import type { AdminWinnie } from "../../shared/utils/admin-winnie";
import type { SignedInOwner } from "../support/owner";
import { describe, expect, it } from "vitest";
import { signInAsAdmin, signInAsOwner } from "../support/owner";
import { api } from "./api";
import { challengeTimerOk, createWinnie, ISO, patchChallenge, winnieTimer, winnieWith } from "./helpers";

// The admin panel's list (#584, spec #566 story 34): every Winnie across all Owners, with its Owner, name, created
// date, number of Challenges and Winnie state.

async function listAll(admin: SignedInOwner): Promise<AdminWinnie[]> {
  const response = await api("/api/admin/winnies", { as: admin });
  expect(response.status).toBe(200);
  return response.json();
}

/** The listed Winnie with this id; the test database holds other tests' Winnies too. */
async function listed(admin: SignedInOwner, winnieId: string): Promise<AdminWinnie> {
  const found = (await listAll(admin)).find(winnie => winnie.id === winnieId);
  if (!found)
    throw new Error(`Winnie ${winnieId} is not in the admin list`);
  return found;
}

describe("the admin panel's list of Winnies", () => {
  it("holds the Winnies of every Owner, each with its Owner, name, created date and number of Challenges", async () => {
    const admin = await signInAsAdmin();
    const kitty = await signInAsOwner("kittyspeedruns");
    const moth = await signInAsOwner("moth");
    const { winnie: first } = await winnieWith(kitty, [
      { game: "Celeste" },
      { game: "Hades", target: 3 },
    ], "Kitty's Winnie");
    const second = await createWinnie(moth, "Moth's Winnie");
    const own = await createWinnie(admin, "The Admin's own");

    const all = await listAll(admin);

    expect(all.find(winnie => winnie.id === first.id)).toEqual({
      id: first.id,
      name: "Kitty's Winnie",
      createdAt: expect.stringMatching(ISO),
      owner: { id: kitty.user.id, name: "kittyspeedruns" },
      challengeCount: 2,
      state: "not-started",
    });
    expect(all.find(winnie => winnie.id === second.id)).toMatchObject({
      name: "Moth's Winnie",
      owner: { id: moth.user.id, name: "moth" },
      challengeCount: 0,
    });
    expect(all.find(winnie => winnie.id === own.id)).toMatchObject({
      owner: { id: admin.user.id },
    });
  });

  it("names nothing of an Owner but their id and name", async () => {
    const admin = await signInAsAdmin();
    const { winnie } = await winnieWith(await signInAsOwner(), [
      { game: "Celeste" },
    ]);

    const row = await listed(admin, winnie.id);

    expect(Object.keys(row).sort()).toEqual([
      "challengeCount",
      "createdAt",
      "id",
      "name",
      "owner",
      "state",
    ]);
    expect(Object.keys(row.owner).sort()).toEqual(["id", "name"]);
  });

  it("lists the newest Winnie first", async () => {
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const older = await createWinnie(owner, "Older");
    const newer = await createWinnie(owner, "Newer");

    const ids = (await listAll(admin)).map(winnie => winnie.id);

    expect(ids.indexOf(newer.id)).toBeLessThan(ids.indexOf(older.id));
  });

  it("tells each Winnie state: Not started, Running, Paused and Complete", async () => {
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const { winnie: notStarted } = await winnieWith(owner, [
      { game: "A" },
    ], "Not started");
    const { winnie: running, challenges: [ran] } = await winnieWith(owner, [
      { game: "B" },
    ], "Running");
    await challengeTimerOk(owner, ran.id, "start");
    const { winnie: paused } = await winnieWith(owner, [
      { game: "C" },
    ], "Paused");
    expect((await winnieTimer(owner, paused.id, "start")).status).toBe(200);
    await new Promise(resolve => setTimeout(resolve, 1100));
    expect((await winnieTimer(owner, paused.id, "stop")).status).toBe(200);
    const { winnie: complete, challenges: [won] } = await winnieWith(owner, [
      { game: "D" },
    ], "Complete");
    expect((await patchChallenge(owner, won.id, { status: "won" })).status).toBe(200);
    // No Challenges: never Complete (GLOSSARY.md).
    const empty = await createWinnie(owner, "Empty");

    const all = await listAll(admin);
    const stateOf = (id: string) => all.find(winnie => winnie.id === id)?.state;

    expect(stateOf(notStarted.id)).toBe("not-started");
    expect(stateOf(running.id)).toBe("running");
    expect(stateOf(paused.id)).toBe("paused");
    expect(stateOf(complete.id)).toBe("complete");
    expect(stateOf(empty.id)).toBe("not-started");
  });
});
