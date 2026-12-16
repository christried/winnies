import type { AdminWinnie, AdminWinnieDetail } from "../../shared/utils/admin-winnie";
import type { SignedInOwner } from "../support/owner";
import { eq } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import { winnie as winnieTable } from "../../server/db/schema";
import { createTestDb } from "../support/db";
import { signInAsAdmin, signInAsOwner } from "../support/owner";
import { api } from "./api";
import { challengeTimerOk, createWinnie, expectAdminPages, ISO, listAdminWinnies, patchChallenge, postWinnie, winnieTimer, winnieWith } from "./helpers";

// The admin panel's list (#584, spec #566 story 34): every Winnie across all Owners, with its Owner, name, created
// date, number of Challenges and Winnie state; and its Game Mode with, for a Gauntlet, its Run (spec #698).

const { pool, db } = createTestDb();
afterAll(() => pool.end());

/** The listed Winnie with this id; the test database holds other tests' Winnies too. */
async function listed(admin: SignedInOwner, winnieId: string): Promise<AdminWinnie> {
  const found = (await listAdminWinnies(admin, [winnieId])).find(winnie => winnie.id === winnieId);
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

    const all = await listAdminWinnies(admin, [first.id, second.id, own.id]);

    expect(all.find(winnie => winnie.id === first.id)).toEqual({
      id: first.id,
      name: "Kitty's Winnie",
      createdAt: expect.stringMatching(ISO),
      owner: { id: kitty.user.id, name: "kittyspeedruns" },
      challengeCount: 2,
      state: "not-started",
      // Its Game Mode (spec #698): a Standard Winnie has no Run of its own
      gameMode: "standard",
      runNumber: null,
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
      "gameMode",
      "id",
      "name",
      "owner",
      "runNumber",
      "state",
    ]);
    expect(Object.keys(row.owner).sort()).toEqual(["id", "name"]);
  });

  it("lists the newest Winnie first", async () => {
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const older = await createWinnie(owner, "Older");
    const newer = await createWinnie(owner, "Newer");

    const ids = (await listAdminWinnies(admin, [older.id, newer.id])).map(winnie => winnie.id);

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

    const all = await listAdminWinnies(admin, [
      notStarted.id,
      running.id,
      paused.id,
      complete.id,
      empty.id,
    ]);
    const stateOf = (id: string) => all.find(winnie => winnie.id === id)?.state;

    expect(stateOf(notStarted.id)).toBe("not-started");
    expect(stateOf(running.id)).toBe("running");
    expect(stateOf(paused.id)).toBe("paused");
    expect(stateOf(complete.id)).toBe("complete");
    expect(stateOf(empty.id)).toBe("not-started");
  });

  // Spec #808 stories 1, 2 and 6 (#832)
  it("comes in pages of 10, 25 or 50, with how many Winnies there are", async () => {
    const admin = await signInAsAdmin();
    for (let owner = 0; owner < 3; owner++) {
      const made = await signInAsOwner();
      for (let winnie = 0; winnie < 9; winnie++)
        await createWinnie(made, `Page ${winnie}`);
    }

    await expectAdminPages(admin, "/api/admin/winnies");
  });
});

describe("the Game Mode in the admin panel", () => {
  it("names each Winnie's Game Mode and, for a Gauntlet, its Run, in the list and on the Winnie's page", async () => {
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const standard = await createWinnie(owner, "Plain");
    const created = await postWinnie(owner, { name: "Stakes", gameMode: "gauntlet", lives: 3 });
    expect(created.status).toBe(200);
    const gauntlet = await created.json() as { id: string };
    // A Run beyond the first, as a Reset (#735) leaves it
    await db.update(winnieTable).set({ runNumber: 4 }).where(eq(winnieTable.id, gauntlet.id));

    expect(await listed(admin, standard.id)).toMatchObject({ gameMode: "standard", runNumber: null });
    expect(await listed(admin, gauntlet.id)).toMatchObject({ gameMode: "gauntlet", runNumber: 4 });

    const opened = async (winnieId: string) => (await api(`/api/admin/winnies/${winnieId}`, { as: admin }).then(r => r.json())) as AdminWinnieDetail;
    expect(await opened(standard.id)).toMatchObject({ gameMode: "standard", runNumber: null });
    expect(await opened(gauntlet.id)).toMatchObject({ gameMode: "gauntlet", runNumber: 4 });
  });
});
