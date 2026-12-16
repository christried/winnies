import { eq } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import { user } from "../../server/db/schema";
import { createTestDb } from "../support/db";
import { signInAsAdmin, signInAsDevOwner, signInAsOwner } from "../support/owner";
import { api } from "./api";
import { catalogCounts, checkTime, expectError, giveReview, listGames, postWinnie, readAdminGame, readChallenges, setExpectedTime, suggestGames, suggestWinConditions, timeChecksOf, uniqueWord, winAndCheck, winConditionOf, winnieWith, winWith } from "./helpers";

// dev Owners outside the Catalog (spec #808 stories 46–48, #831): the dev sign-in's seed plays "Celeste #01" and the
// like on staging and next, and only real play feeds the Catalog. Every read of it leaves a dev Owner's Challenges out;
// a Game or a Variant only they point to is gone from it at once, and nothing is deleted. The Catalog is one for the
// whole run, so every test plays Games of its own word.

const { db, pool } = createTestDb();
afterAll(() => pool.end());

describe("a dev Owner's Challenges", () => {
  it("are never suggested, and count no Owner of a Game a real Owner plays too", async () => {
    const word = uniqueWord();
    const dev = await signInAsDevOwner();
    const [real, other] = [await signInAsOwner(), await signInAsOwner()];
    await winnieWith(dev, [
      { game: `Celeste ${word} #01`, spec: "Any%" },
      { game: `Celeste ${word} #11` },
      { game: `${word} Shared`, spec: "Dev run" },
      { game: `${word} Shared`, spec: "Dev run" },
    ]);
    // Without the dev Owner's two, Shared has fewer Owners and Challenges than Wide
    await winnieWith(real, [
      { game: `${word} Shared`, spec: "Real run" },
      { game: `${word} Wide` },
    ]);
    await winnieWith(other, [
      { game: `${word} Wide` },
    ]);

    expect(await suggestGames(real, `${word} cel`)).toEqual([]);
    expect(await suggestGames(dev, word)).toEqual([`${word} Wide`, `${word} Shared`]);
    expect(await suggestWinConditions(real, `Celeste ${word} #01`)).toEqual([]);
    expect(await suggestWinConditions(dev, `${word} Shared`)).toEqual(["Real run"]);
  });

  it("are never in the admin panel's Games, its Game's page or its counts", async () => {
    const word = uniqueWord();
    const admin = await signInAsAdmin();
    const dev = await signInAsDevOwner();
    const real = await signInAsOwner();
    const { challenges: [devOnly, devShared] } = await winnieWith(dev, [
      { game: `Celeste ${word}`, spec: "Any%" },
      { game: `Hades ${word}`, spec: "Dev run" },
    ]);
    await winnieWith(real, [
      { game: `Hades ${word}`, spec: "Heat 32" },
    ]);

    expect((await listGames(admin, { review: "all", text: word })).rows.map(({ name, ownerCount, challengeCount, unreviewedWinConditionCount }) => ({
      name,
      ownerCount,
      challengeCount,
      unreviewedWinConditionCount,
    }))).toEqual([
      {
        name: `Hades ${word}`,
        ownerCount: 1,
        challengeCount: 1,
        unreviewedWinConditionCount: 1,
      },
    ]);
    // Nor in the list's total (#832)
    expect((await listGames(admin, { review: "all", text: word })).total).toBe(1);
    expect((await readAdminGame(admin, devShared.gameId)).winConditions.map(({ name, ownerCount, challengeCount }) => ({ name, ownerCount, challengeCount }))).toEqual([
      { name: "Heat 32", ownerCount: 1, challengeCount: 1 },
    ]);
    expect((await readAdminGame(admin, devShared.gameId)).spellings).toEqual([
      { spelling: `Hades ${word}`, challengeCount: 1 },
    ]);
    await expectError(await api(`/api/admin/catalog/games/${devOnly.gameId}`, { as: admin }), 404, "game-not-found");
    expect(await catalogCounts(admin, devOnly.gameId)).toEqual({ unreviewedGames: 0, unreviewedWinConditions: 0, openTimeChecks: 0 });
    expect(await catalogCounts(admin, devShared.gameId)).toEqual({ unreviewedGames: 1, unreviewedWinConditions: 1, openTimeChecks: 0 });
  });

  it("never wait for a Time check, and can't be given one", async () => {
    const word = uniqueWord();
    const admin = await signInAsAdmin();
    const dev = await signInAsDevOwner();
    const { challenges: [won] } = await winnieWith(dev, [
      { game: `Celeste ${word}`, spec: "Any%" },
    ]);
    await winWith(db, dev, won.id, 1800);

    expect(await timeChecksOf(admin, word)).toEqual([]);
    expect((await catalogCounts(admin, won.gameId)).openTimeChecks).toBe(0);
    await expectError(await checkTime(admin, { id: won.id, seconds: 1800, winConditionId: won.winConditionId }, "counts"), 409, "time-check-changed");
  });

  it("have no time that counts towards an Expected time, also one counted before", async () => {
    const word = uniqueWord();
    const admin = await signInAsAdmin();
    const [real, turned] = [await signInAsOwner(), await signInAsOwner()];
    const { challenges: [first] } = await winnieWith(real, [
      { game: `Hades ${word}`, spec: "Heat 32" },
    ]);
    const { challenges: [second] } = await winnieWith(turned, [
      { game: `Hades ${word}`, spec: "Heat 32" },
    ]);
    await winAndCheck(db, admin, real, first.id, 1000, "counts");
    await winAndCheck(db, admin, turned, second.id, 3000, "counts");
    expect(await winConditionOf(admin, first)).toMatchObject({ countedTimeCount: 2, expectedSeconds: 2000 });

    // As staging's dev Owners were before #831: their times checked like any
    await db.update(user).set({ email: `owner-${turned.user.id}@dev.winnies.invalid` }).where(eq(user.id, turned.user.id));

    expect(await winConditionOf(admin, first)).toMatchObject({ countedTimeCount: 1, expectedSeconds: 1000 });
  });

  it("put no Variant in the Surprise's pool", async () => {
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const listed = await Promise.all([
      signInAsDevOwner(),
      signInAsOwner(),
    ].map(async (player) => {
      const { challenges: [played] } = await winnieWith(await player, [
        { game: `Celeste ${uniqueWord()}`, spec: "Any%" },
      ]);
      await giveReview(admin, `win-conditions/${played.winConditionId}`, "approved");
      expect((await setExpectedTime(admin, played.winConditionId, 3600)).status).toBe(200);
      return played;
    }));

    const created = await postWinnie(owner, {
      name: "Friday",
      surprise: {
        hours: 6,
        winConditionIds: listed.map(played => played.winConditionId),
      },
    });

    expect(created.status).toBe(200);
    expect((await readChallenges(owner, (await created.json()).id)).map(challenge => challenge.winConditionId)).toEqual([listed[1]!.winConditionId]);
  });
});
