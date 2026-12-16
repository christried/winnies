import type { AdminWinnie, AdminWinnieDetail } from "../../shared/utils/admin-winnie";
import type { SignedInOwner } from "../support/owner";
import { eq, sql } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import { winnie as winnieTable } from "../../server/db/schema";
import { createTestDb } from "../support/db";
import { signInAsAdmin, signInAsOwner } from "../support/owner";
import { api } from "./api";
import { challengeTimerOk, createGauntlet, createWinnie, expectAdminPages, expectError, ISO, listAdminWinnies, patchChallenge, postWinnie, readAdminPage, uniqueWord, winnieTimer, winnieWith } from "./helpers";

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

// Spec #808 stories 5, 30 to 32 (#833): the search, the filters and the sorts run on the server, over every page. The
// test database holds every test's Winnies, so each test searches a word of its own and reads only its Winnies.
describe("searching, filtering and sorting the admin panel's Winnies", () => {
  /** The names of the Winnies a query lists, in the list's order, from a page of 50. */
  async function namesOf(admin: SignedInOwner, query: Record<string, string>): Promise<string[]> {
    return (await readAdminPage<AdminWinnie>(admin, "/api/admin/winnies", { size: "50", ...query })).rows.map(winnie => winnie.name);
  }

  /** Sets a Winnie's dates and Total Timer as if it had been played so, days ago: no test waits for days. */
  async function playedSo(winnieId: string, { created, played, running = false }: { created: number; played?: number; running?: boolean }) {
    const daysAgo = (days: number) => sql`now() - make_interval(days => ${days})`;
    await db.update(winnieTable).set({
      createdAt: daysAgo(created),
      lastPlayedAt: played === undefined
        ? null
        : daysAgo(played),
      totalAccumulatedSeconds: played === undefined
        ? 0
        : 60,
      totalRunningSince: running
        ? daysAgo(played ?? 0)
        : null,
    }).where(eq(winnieTable.id, winnieId));
  }

  it("finds Winnies by a part of their name or their Owner's Display name, whatever the case, over every page", async () => {
    const admin = await signInAsAdmin();
    const word = uniqueWord();
    const names: string[] = [];
    for (const made of [await signInAsOwner(), await signInAsOwner()]) {
      for (let i = 0; i < 6; i++) {
        names.push(`${word} ${names.length}`);
        await createWinnie(made, names.at(-1));
      }
    }
    // An Owner whose Display name holds the word, with a Winnie whose name does not
    const fan = await signInAsOwner(`Fan of ${word}`);
    await createWinnie(fan, "Plain name");
    await createWinnie(await signInAsOwner(), "Nobody's word");

    const searched = {
      text: word.slice(1, 7).toUpperCase(),
    };
    const first = await readAdminPage<AdminWinnie>(admin, "/api/admin/winnies", searched);
    expect(first).toMatchObject({ total: 13, page: 1 });
    expect(first.rows).toHaveLength(10);
    const second = await readAdminPage<AdminWinnie>(admin, "/api/admin/winnies", { ...searched, page: "2" });
    expect(second).toMatchObject({ total: 13, page: 2 });
    expect([
      ...first.rows,
      ...second.rows,
    ].map(winnie => winnie.name).sort()).toEqual([...names, "Plain name"].sort());

    expect(await namesOf(admin, { text: `Fan of ${word}` })).toEqual(["Plain name"]);
    expect(await namesOf(admin, { text: `${word} 1` })).toEqual([`${word} 11`, `${word} 10`, `${word} 1`]);
    expect(await namesOf(admin, {
      text: uniqueWord(),
    })).toEqual([]);
  });

  it("filters by the Winnie states that are on, and by Game Mode, together with the search", async () => {
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const word = uniqueWord();
    const notStarted = await createWinnie(owner, `${word} not started`);
    const running = await createWinnie(owner, `${word} running`);
    await playedSo(running.id, { created: 3, played: 1, running: true });
    const paused = await createWinnie(owner, `${word} paused`);
    await playedSo(paused.id, { created: 3, played: 1 });
    const givenUp = await createWinnie(owner, `${word} given up`);
    await playedSo(givenUp.id, { created: 3, played: 1 });
    await db.update(winnieTable).set({ givenUpAt: sql`now()` }).where(eq(winnieTable.id, givenUp.id));
    const { winnie: complete, challenges: [won] } = await winnieWith(owner, [
      { game: "Celeste" },
    ], `${word} complete`);
    expect((await patchChallenge(owner, won.id, { status: "won" })).status).toBe(200);
    const gauntlet = await createGauntlet(await signInAsOwner(), { name: `${word} gauntlet`, lives: 3 });
    await playedSo(gauntlet.id, { created: 3, played: 1, running: true });
    const states = async (query: Record<string, string>) => (await readAdminPage<AdminWinnie>(admin, "/api/admin/winnies", {
      text: word,
      size: "50",
      ...query,
    })).rows.map(winnie => [winnie.name, winnie.state]).sort();

    expect(await states({ state: "not-started" })).toEqual([
      [notStarted.name, "not-started"],
    ]);
    expect(await states({ state: "given-up" })).toEqual([
      [givenUp.name, "given-up"],
    ]);
    expect(await states({ state: "complete" })).toEqual([
      [complete.name, "complete"],
    ]);
    expect(await states({ state: "running,paused" })).toEqual([
      [gauntlet.name, "running"],
      [paused.name, "paused"],
      [running.name, "running"],
    ]);
    expect(await states({ mode: "gauntlet" })).toEqual([
      [gauntlet.name, "running"],
    ]);
    expect(await states({ state: "running", mode: "standard" })).toEqual([
      [running.name, "running"],
    ]);
    expect((await readAdminPage(admin, "/api/admin/winnies", { text: word, state: "paused,running", mode: "standard" })).total).toBe(2);
  });

  it("sorts by Last played or Created, newest or oldest first, as the Profile does", async () => {
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const word = uniqueWord();
    const make = async (name: string, how: Parameters<typeof playedSo>[1]) => {
      const made = await createWinnie(owner, `${word} ${name}`);
      await playedSo(made.id, how);
    };
    await make("A", { created: 50 });
    await make("B", { created: 40, played: 30 });
    // Running counts as played now, however long ago it was started
    await make("C", { created: 30, played: 35, running: true });
    await make("D", { created: 20, played: 10 });
    await make("E", { created: 10 });
    const order = async (sort?: string) => (await namesOf(admin, {
      text: word,
      ...(sort
        ? { sort }
        : {}),
    })).map(name => name.slice(word.length + 1));

    expect(await order("played-newest")).toEqual(["C", "D", "B", "E", "A"]);
    expect(await order("played-oldest")).toEqual(["B", "D", "C", "E", "A"]);
    expect(await order("created-newest")).toEqual(["E", "D", "C", "B", "A"]);
    expect(await order("created-oldest")).toEqual(["A", "B", "C", "D", "E"]);
    // Newest created first, as before there were sorts
    expect(await order()).toEqual(["E", "D", "C", "B", "A"]);
  });

  it("refuses a sort, a state or a Game Mode that is not one, and a search longer than an email", async () => {
    const admin = await signInAsAdmin();

    for (const query of [
      "sort=best",
      "state=sleeping",
      "state=running,sleeping",
      "mode=coop",
      `text=${"a".repeat(255)}`,
    ])
      await expectError(await api(`/api/admin/winnies?${query}`, { as: admin }), 400, "invalid");
  });
});
