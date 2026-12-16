import type { AdminTimeCheck } from "../../shared/utils/admin-catalog";
import type { SignedInOwner } from "../support/owner";
import { afterAll, describe, expect, it } from "vitest";
import { createTestDb } from "../support/db";
import { signInAsAdmin, signInAsOwner } from "../support/owner";
import { overlayApiPath, shareApiPath } from "../support/share-address";
import { api } from "./api";
import { catalogCounts, checkTime, confirmReset, createChallenge, createGauntlet, deleteChallenge, expectError, expectValidationError, giveReview, giveTimeCheck, lose, patchChallenge, readAdminPage, readWinnie, setCount, timeChecksOf, timerAt, uniqueWord, winConditionOf, winnieWith, winWith } from "./helpers";

// The Time checks (spec #654, #705): every Won Challenge with a time waits for an Admin's check, which lets its time
// count towards its Variant's Expected time or not. The Catalog is one for the whole run, so every test plays
// Games of its own and reads the rows of its own word out of the whole list, and the counts of its own Games.

const { db, pool } = createTestDb();
afterAll(() => pool.end());

/**
 * Un-wins a Challenge, as its Owner.
 * @param owner its Owner
 * @param challengeId the Challenge
 */
async function unwin(owner: SignedInOwner, challengeId: string) {
  expect((await patchChallenge(owner, challengeId, { status: "active" })).status).toBe(200);
}

/**
 * Wins a Challenge with a Counter and a time, as its Owner: its timer stopped at the time, then its Counter set to its
 * count, which Wins it at its Target.
 * @param owner its Owner
 * @param challengeId the Challenge
 * @param seconds its time
 * @param count its Counter's count, at least its Target
 */
async function winWithCount(owner: SignedInOwner, challengeId: string, seconds: number, count: number) {
  await timerAt(db, challengeId, seconds, null);
  expect((await setCount(owner, challengeId, count)).status).toBe(200);
}

/**
 * What a Variant's counted times make, as its Game's page shows it.
 * @param admin the Admin
 * @param seen a Challenge of it: its Game's and its Variant's ids
 * @param seen.gameId its Game
 * @param seen.winConditionId the Variant
 * @returns how many count, and the Expected time
 */
async function expectedOf(admin: SignedInOwner, seen: { gameId: string; winConditionId: string }) {
  const { countedTimeCount, expectedSeconds } = await winConditionOf(admin, seen);
  return { countedTimeCount, expectedSeconds };
}

describe("the open Time checks", () => {
  it("list a Won Challenge with a time, with its texts, the Catalog's names, its time, Counter and Winnie", async () => {
    const word = uniqueWord();
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const { winnie, challenges: [hitless] } = await winnieWith(owner, [
      { game: `Elden Ring ${word}`, spec: "Hitless", target: 3 },
      { game: `elden ring ${word} `, spec: " hitless" },
    ]);
    await winWith(db, owner, hitless.id, 5400);

    expect(await timeChecksOf(admin, word)).toEqual([
      {
        id: hitless.id,
        game: `Elden Ring ${word}`,
        spec: "Hitless",
        gameName: `Elden Ring ${word}`,
        winConditionName: "Hitless",
        winConditionId: hitless.winConditionId,
        seconds: 5400,
        count: 3,
        target: 3,
        winnieId: winnie.id,
        countedTimeCount: 0,
        expectedSeconds: null,
        countable: false,
      },
    ]);
  });

  it("name the Game and the Variant by an Admin's fixed names (#704)", async () => {
    const word = uniqueWord();
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const { challenges: [hitless] } = await winnieWith(owner, [
      { game: `elden ring ${word}`, spec: "hitless" },
    ]);
    await winWith(db, owner, hitless.id, 5400);
    const fix = async (what: string, name: string) => expect((await api(`/api/admin/catalog/${what}/name`, {
      as: admin,
      method: "PUT",
      json: { name },
    })).status).toBe(200);
    await fix(`games/${hitless.gameId}`, `Elden Ring ${word}`);
    await fix(`win-conditions/${hitless.winConditionId}`, "Hitless");

    const [row] = await timeChecksOf(admin, word);
    expect(row).toMatchObject({
      game: `elden ring ${word}`,
      spec: "hitless",
      gameName: `Elden Ring ${word}`,
      winConditionName: "Hitless",
    });
  });

  it("never list one with no time, an Open one, or one of a Rejected Game or Variant, until it is approved", async () => {
    const word = uniqueWord();
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const { challenges: [noTime, open, rejectedGame, rejectedWinCondition] } = await winnieWith(owner, [
      { game: `Celeste ${word}` },
      { game: `Celeste ${word}`, spec: "Golden" },
      { game: `Joke ${word}` },
      { game: `Celeste ${word}`, spec: "load the washing machine" },
    ]);
    expect((await patchChallenge(owner, noTime.id, { status: "won" })).status).toBe(200);
    await timerAt(db, open.id, 300, null);
    await winWith(db, owner, rejectedGame.id, 60);
    await winWith(db, owner, rejectedWinCondition.id, 120);
    expect((await timeChecksOf(admin, word)).map(row => row.id)).toEqual([rejectedWinCondition.id, rejectedGame.id]);

    await giveReview(admin, `games/${rejectedGame.gameId}`, "rejected");
    await giveReview(admin, `win-conditions/${rejectedWinCondition.winConditionId}`, "rejected");
    expect(await timeChecksOf(admin, word)).toEqual([]);

    await giveReview(admin, `games/${rejectedGame.gameId}`, "approved");
    await giveReview(admin, `win-conditions/${rejectedWinCondition.winConditionId}`, "approved");
    expect((await timeChecksOf(admin, word)).map(row => row.id)).toEqual([rejectedWinCondition.id, rejectedGame.id]);
  });

  it("list the Challenges of the most played Games first, and of one Game the one that waits longest first", async () => {
    const word = uniqueWord();
    const admin = await signInAsAdmin();
    const [first, second] = [await signInAsOwner(), await signInAsOwner()];
    const { challenges: [alphaNone, alphaHitless, betaFirst] } = await winnieWith(first, [
      { game: `Alpha ${word}` },
      { game: `Alpha ${word}`, spec: "Hitless" },
      { game: `Beta ${word}` },
    ]);
    const { challenges: [betaSecond] } = await winnieWith(second, [
      { game: `Beta ${word}` },
    ]);
    // Beta has two Owners, Alpha one; within each, the order they were Won in
    await winWith(db, first, alphaHitless.id, 60);
    await winWith(db, second, betaSecond.id, 60);
    await winWith(db, first, alphaNone.id, 60);
    await winWith(db, first, betaFirst.id, 60);

    expect((await timeChecksOf(admin, word)).map(row => row.id)).toEqual([
      betaSecond.id,
      betaFirst.id,
      alphaHitless.id,
      alphaNone.id,
    ]);
  });

  // Spec #808 stories 1, 2 and 6 (#832)
  it("come in pages of 10, 25 or 50, with how many wait", async () => {
    const word = uniqueWord();
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const { challenges } = await winnieWith(owner, [
      { game: `Elden Ring ${word}` },
      { game: `Elden Ring ${word}` },
      { game: `Elden Ring ${word}` },
    ]);
    for (const challenge of challenges)
      await winWith(db, owner, challenge.id, 60);
    const path = "/api/admin/catalog/time-checks";

    const first = await readAdminPage<AdminTimeCheck>(admin, path);
    expect(first.page).toBe(1);
    expect(first.total).toBeGreaterThanOrEqual(3);
    expect(first.rows).toHaveLength(Math.min(10, first.total));
    const wide = await readAdminPage<AdminTimeCheck>(admin, path, { size: "25" });
    expect(wide.rows).toHaveLength(Math.min(25, wide.total));
    const past = await readAdminPage<AdminTimeCheck>(admin, path, { size: "10", page: "1000000" });
    expect(past.page).toBe(Math.ceil(past.total / 10));
    expect(past.rows.length).toBeGreaterThan(0);
    // The pages read one after the other hold every one, in the list's order
    expect((await timeChecksOf(admin, word)).map(row => row.id)).toHaveLength(3);

    for (const query of ["size=20", "page=0"])
      await expectError(await api(`${path}?${query}`, { as: admin }), 400, "invalid");
  });

  it("are counted on the nav", async () => {
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const { challenges: [won] } = await winnieWith(owner, [
      { game: `Celeste ${uniqueWord()}` },
    ]);

    const open = async () => (await catalogCounts(admin, won.gameId)).openTimeChecks;
    expect(await open()).toBe(0);

    await winWith(db, owner, won.id, 60);
    expect(await open()).toBe(1);

    await unwin(owner, won.id);
    expect(await open()).toBe(0);
  });
});

describe("a Time check", () => {
  it("of Counts lets its time count towards its Variant, which has an Expected time from then on, and it waits no more", async () => {
    const word = uniqueWord();
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const { challenges: [hitless] } = await winnieWith(owner, [
      { game: `Elden Ring ${word}`, spec: "Hitless" },
    ]);
    await winWith(db, owner, hitless.id, 5400);
    const [seen] = await timeChecksOf(admin, word);

    expect(await giveTimeCheck(admin, seen!, "counts")).toEqual({
      id: hitless.id,
      result: "counts",
      winCondition: {
        id: hitless.winConditionId,
        countedTimeCount: 1,
        expectedSeconds: 5400,
        countable: false,
      },
    });
    expect(await timeChecksOf(admin, word)).toEqual([]);
    expect(await expectedOf(admin, hitless)).toEqual({ countedTimeCount: 1, expectedSeconds: 5400 });
  });

  it("of Doesn't count lets its time count towards nothing, and it waits no more", async () => {
    const word = uniqueWord();
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const { challenges: [hitless] } = await winnieWith(owner, [
      { game: `Elden Ring ${word}`, spec: "Hitless" },
    ]);
    await winWith(db, owner, hitless.id, 3);
    const [seen] = await timeChecksOf(admin, word);

    expect(await giveTimeCheck(admin, seen!, "doesnt-count")).toEqual({
      id: hitless.id,
      result: "doesnt-count",
      winCondition: {
        id: hitless.winConditionId,
        countedTimeCount: 0,
        expectedSeconds: null,
        countable: false,
      },
    });
    expect(await timeChecksOf(admin, word)).toEqual([]);
    expect(await expectedOf(admin, hitless)).toEqual({ countedTimeCount: 0, expectedSeconds: null });
  });

  it("is refused with a conflict when the Challenge no longer waits with the time and Variant the Admin saw", async () => {
    const word = uniqueWord();
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const { challenges: [hitless] } = await winnieWith(owner, [
      { game: `Elden Ring ${word}`, spec: "Hitless" },
    ]);
    await winWith(db, owner, hitless.id, 600);
    const [seen] = await timeChecksOf(admin, word);

    // Another time
    await unwin(owner, hitless.id);
    await winWith(db, owner, hitless.id, 700);
    await expectError(await checkTime(admin, seen!, "counts"), 409, "time-check-changed");
    // Another Variant
    await expectError(await checkTime(admin, {
      ...seen!,
      seconds: 700,
      winConditionId: crypto.randomUUID(),
    }, "counts"), 409, "time-check-changed");
    // Checked already
    await giveTimeCheck(admin, { ...seen!, seconds: 700 }, "doesnt-count");
    await expectError(await checkTime(admin, { ...seen!, seconds: 700 }, "counts"), 409, "time-check-changed");
    // Open, or gone
    await unwin(owner, hitless.id);
    await expectError(await checkTime(admin, { ...seen!, seconds: 700 }, "counts"), 409, "time-check-changed");
    await expectError(await checkTime(admin, {
      ...seen!,
      id: crypto.randomUUID(),
    }, "counts"), 409, "time-check-changed");
    expect(await expectedOf(admin, hitless)).toEqual({ countedTimeCount: 0, expectedSeconds: null });
  });

  it("is refused for anything but Counts or Doesn't count, a time and a Variant", async () => {
    const admin = await signInAsAdmin();
    const seen = {
      id: crypto.randomUUID(),
      seconds: 60,
      winConditionId: crypto.randomUUID(),
    };

    await expectValidationError(await checkTime(admin, seen, "maybe"), "result", "invalid");
    await expectValidationError(await checkTime(admin, { ...seen, seconds: 1.5 }, "counts"), "seconds", "invalid");
    await expectValidationError(await checkTime(admin, { ...seen, winConditionId: "nope" }, "counts"), "winConditionId", "invalid-id");
  });

  it("is due again for a Challenge Won again with another time, whose new check replaces its counted time", async () => {
    const word = uniqueWord();
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const { challenges: [hitless] } = await winnieWith(owner, [
      { game: `Elden Ring ${word}`, spec: "Hitless" },
    ]);
    await winWith(db, owner, hitless.id, 600);
    await giveTimeCheck(admin, (await timeChecksOf(admin, word))[0]!, "counts");

    await unwin(owner, hitless.id);
    await winWith(db, owner, hitless.id, 900);

    const [again] = await timeChecksOf(admin, word);
    expect(again).toMatchObject({ id: hitless.id, seconds: 900 });
    // The time counted is no longer its time
    expect(await expectedOf(admin, hitless)).toEqual({ countedTimeCount: 0, expectedSeconds: null });
    await giveTimeCheck(admin, again!, "counts");
    expect(await expectedOf(admin, hitless)).toEqual({ countedTimeCount: 1, expectedSeconds: 900 });
  });

  it("is due again for a Challenge an Owner's edit or an Admin's repair points to another Variant", async () => {
    const word = uniqueWord();
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const { challenges: [hitless] } = await winnieWith(owner, [
      { game: `Elden Ring ${word}`, spec: "Hitless" },
    ]);
    await winWith(db, owner, hitless.id, 600);
    await giveTimeCheck(admin, (await timeChecksOf(admin, word))[0]!, "counts");

    expect((await patchChallenge(owner, hitless.id, { spec: "All bosses" })).status).toBe(200);
    const [edited] = await timeChecksOf(admin, word);
    expect(edited).toMatchObject({ id: hitless.id, seconds: 600, winConditionName: "All bosses" });
    expect(await expectedOf(admin, hitless)).toEqual({ countedTimeCount: 0, expectedSeconds: null });
    await giveTimeCheck(admin, edited!, "counts");

    expect((await api(`/api/admin/challenges/${hitless.id}`, {
      as: admin,
      method: "PATCH",
      json: { spec: "Any%" },
    })).status).toBe(200);
    expect(await timeChecksOf(admin, word)).toMatchObject([
      { id: hitless.id, seconds: 600, winConditionName: "Any%" },
    ]);
    expect(await expectedOf(admin, { gameId: hitless.gameId, winConditionId: edited!.winConditionId })).toEqual({ countedTimeCount: 0, expectedSeconds: null });
  });

  it("is due for a Challenge an Admin's repair wins with a time", async () => {
    const word = uniqueWord();
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const { challenges: [hitless] } = await winnieWith(owner, [
      { game: `Elden Ring ${word}`, spec: "Hitless" },
    ]);
    await timerAt(db, hitless.id, 600, null);

    expect((await api(`/api/admin/challenges/${hitless.id}`, {
      as: admin,
      method: "PATCH",
      json: { won: true },
    })).status).toBe(200);

    expect(await timeChecksOf(admin, word)).toMatchObject([
      { id: hitless.id, seconds: 600 },
    ]);
  });

  it("takes the time in the Run in a Gauntlet, and is due again for a Challenge Won in the next Run", async () => {
    const word = uniqueWord();
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const gauntlet = await createGauntlet(owner, { lives: 2 });
    const hitless = await createChallenge(owner, gauntlet.id, { game: `Elden Ring ${word}`, spec: "Hitless" });
    const other = await createChallenge(owner, gauntlet.id, { game: `Celeste ${word}` });
    await winWith(db, owner, hitless.id, 600);
    await giveTimeCheck(admin, (await timeChecksOf(admin, word))[0]!, "counts");

    // The Reset opens it again: its time no longer counts
    await lose(owner, other.id);
    await confirmReset(owner, other.id);
    expect(await expectedOf(admin, hitless)).toEqual({ countedTimeCount: 0, expectedSeconds: null });

    // 600 seconds in Run 1, 300 in Run 2
    await winWith(db, owner, hitless.id, 900);
    expect(await timeChecksOf(admin, word)).toMatchObject([
      { id: hitless.id, seconds: 300 },
    ]);
  });
});

// Spec #808 stories 12 to 19, ADR 0016 (#839): an Admin corrects in the row the time and the Units a Time check Counts
// with, sent beside the time and Variant loaded; the Challenge keeps its own, and a stale load is refused as before.
describe("a Time check with corrections", () => {
  it("of Counts counts the corrected time and Units, the Expected time being their median per Unit, and never changes the Challenge", async () => {
    const word = uniqueWord();
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const { winnie, challenges: [wins, other] } = await winnieWith(owner, [
      { game: `Mystery Heroes ${word}`, spec: "Wins", target: 1 },
      { game: `Mystery Heroes ${word}`, spec: "Wins", target: 1 },
    ]);
    await winWithCount(owner, wins.id, 7200, 1);
    await winWithCount(owner, other.id, 1500, 1);
    const seen = (await timeChecksOf(admin, word)).find(row => row.id === wins.id)!;

    // A timer left running: 2 hours that were 1 hour 30, for 3 wins where the Counter stood at 1
    expect(await giveTimeCheck(admin, seen, "counts", { seconds: 5400, units: 3 })).toEqual({
      id: wins.id,
      result: "counts",
      winCondition: {
        id: wins.winConditionId,
        countedTimeCount: 1,
        expectedSeconds: 1800,
        countable: true,
      },
    });
    const [rest] = await timeChecksOf(admin, word);
    await giveTimeCheck(admin, rest!, "counts", { seconds: 1500, units: 1 });
    // 1800 and 1500 a Unit
    expect(await expectedOf(admin, wins)).toEqual({ countedTimeCount: 2, expectedSeconds: 1650 });

    const challenge = (await readWinnie(owner, winnie.id)).challenges.find(one => one.id === wins.id)!;
    expect(challenge).toMatchObject({
      status: "won",
      accumulatedSeconds: 7200,
      count: 1,
      target: 1,
    });
  });

  // A Challenge without a Counter is one Unit (ADR 0016, spec #808 story 22): Units an Admin sends for one would give
  // its Variant a time per Unit while nothing makes it Countable
  it("of Counts is refused, counting nothing, with Units other than 1 for a Challenge without a Counter", async () => {
    const word = uniqueWord();
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const { challenges: [hitless] } = await winnieWith(owner, [
      { game: `Elden Ring ${word}`, spec: "Hitless" },
    ]);
    await winWith(db, owner, hitless.id, 3600);
    const [seen] = await timeChecksOf(admin, word);

    await expectValidationError(await checkTime(admin, seen!, "counts", { seconds: 3600, units: 3 }), "units", "invalid");
    expect(await expectedOf(admin, hitless)).toEqual({ countedTimeCount: 0, expectedSeconds: null });
    expect(await timeChecksOf(admin, word)).toHaveLength(1);

    // Its one Unit, sent or left out, counts; Doesn't count takes no notice of Units
    expect(await giveTimeCheck(admin, seen!, "counts", { seconds: 3000, units: 1 })).toMatchObject({
      winCondition: { countedTimeCount: 1, expectedSeconds: 3000, countable: false },
    });
  });

  it("keeps counting while its Challenge stays Won with the time it was checked for, and stops once it is Won with another", async () => {
    const word = uniqueWord();
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const { challenges: [wins] } = await winnieWith(owner, [
      { game: `Mystery Heroes ${word}`, spec: "Wins" },
    ]);
    await winWith(db, owner, wins.id, 7200);
    await giveTimeCheck(admin, (await timeChecksOf(admin, word))[0]!, "counts", { seconds: 1800, units: 1 });

    await unwin(owner, wins.id);
    expect((await patchChallenge(owner, wins.id, { status: "won" })).status).toBe(200);
    expect(await timeChecksOf(admin, word)).toEqual([]);
    expect(await expectedOf(admin, wins)).toEqual({ countedTimeCount: 1, expectedSeconds: 1800 });

    await unwin(owner, wins.id);
    await winWith(db, owner, wins.id, 3600);
    expect(await timeChecksOf(admin, word)).toMatchObject([
      { id: wins.id, seconds: 3600 },
    ]);
    expect(await expectedOf(admin, wins)).toEqual({ countedTimeCount: 0, expectedSeconds: null });
  });

  it("is refused with a conflict, counting nothing, when the Challenge no longer waits with the time the Admin loaded", async () => {
    const word = uniqueWord();
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const { challenges: [hitless] } = await winnieWith(owner, [
      { game: `Elden Ring ${word}`, spec: "Hitless" },
    ]);
    await winWith(db, owner, hitless.id, 600);
    const [seen] = await timeChecksOf(admin, word);

    await unwin(owner, hitless.id);
    await winWith(db, owner, hitless.id, 700);
    // The correction is the Challenge's time now, but the load was not
    await expectError(await checkTime(admin, seen!, "counts", { seconds: 700, units: 1 }), 409, "time-check-changed");
    expect(await expectedOf(admin, hitless)).toEqual({ countedTimeCount: 0, expectedSeconds: null });
  });

  it("is refused for a corrected time or Units that is not a whole number from 1", async () => {
    const admin = await signInAsAdmin();
    const seen = {
      id: crypto.randomUUID(),
      seconds: 60,
      winConditionId: crypto.randomUUID(),
    };

    for (const seconds of [0, 1.5, "60"])
      await expectValidationError(await checkTime(admin, seen, "counts", { seconds, units: 1 }), "countedSeconds", "invalid");
    for (const units of [0, 2.5, 10_000])
      await expectValidationError(await checkTime(admin, seen, "counts", { seconds: 60, units }), "units", "invalid");
  });
});

describe("a counted time", () => {
  it("stops counting while its Challenge is un-won, and counts again without a check once it is Won with the same time", async () => {
    const word = uniqueWord();
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const { challenges: [hitless] } = await winnieWith(owner, [
      { game: `Elden Ring ${word}`, spec: "Hitless" },
    ]);
    await winWith(db, owner, hitless.id, 600);
    await giveTimeCheck(admin, (await timeChecksOf(admin, word))[0]!, "counts");

    await unwin(owner, hitless.id);
    expect(await expectedOf(admin, hitless)).toEqual({ countedTimeCount: 0, expectedSeconds: null });

    expect((await patchChallenge(owner, hitless.id, { status: "won" })).status).toBe(200);
    expect(await timeChecksOf(admin, word)).toEqual([]);
    expect(await expectedOf(admin, hitless)).toEqual({ countedTimeCount: 1, expectedSeconds: 600 });
  });

  it("stops counting when its Won Challenge's timer is reset", async () => {
    const word = uniqueWord();
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const { challenges: [hitless] } = await winnieWith(owner, [
      { game: `Elden Ring ${word}`, spec: "Hitless" },
    ]);
    await winWith(db, owner, hitless.id, 600);
    await giveTimeCheck(admin, (await timeChecksOf(admin, word))[0]!, "counts");

    expect((await api(`/api/challenges/${hitless.id}/timer`, {
      as: owner,
      method: "POST",
      json: { action: "reset" },
    })).status).toBe(200);

    expect(await timeChecksOf(admin, word)).toEqual([]);
    expect(await expectedOf(admin, hitless)).toEqual({ countedTimeCount: 0, expectedSeconds: null });
  });

  it("survives the deletion of its Challenge and of its Winnie", async () => {
    const word = uniqueWord();
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const { challenges: [first, second] } = await winnieWith(owner, [
      { game: `Elden Ring ${word}`, spec: "Hitless" },
      { game: `Elden Ring ${word}`, spec: "Hitless" },
    ]);
    const { winnie: other, challenges: [third] } = await winnieWith(owner, [
      { game: `Elden Ring ${word}`, spec: "Hitless" },
    ]);
    await winWith(db, owner, first.id, 100);
    await winWith(db, owner, second.id, 200);
    await winWith(db, owner, third.id, 300);
    for (const seen of await timeChecksOf(admin, word))
      await giveTimeCheck(admin, seen, "counts");

    expect((await deleteChallenge(owner, first.id)).status).toBe(200);
    expect((await api(`/api/winnies/${other.id}`, { as: owner, method: "DELETE" })).status).toBe(200);

    expect(await expectedOf(admin, second)).toEqual({ countedTimeCount: 3, expectedSeconds: 200 });
  });
});

describe("the Expected time", () => {
  it("is the median of the counted times, of an even number the mean of the middle two, rounded to the second", async () => {
    const word = uniqueWord();
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const { challenges } = await winnieWith(owner, [
      { game: `Elden Ring ${word}`, spec: "Hitless" },
      { game: `Elden Ring ${word}`, spec: "Hitless" },
      { game: `Elden Ring ${word}`, spec: "Hitless" },
      { game: `Elden Ring ${word}`, spec: "Hitless" },
    ]);
    const [a, b, c, d] = challenges;
    await winWith(db, owner, a.id, 301);
    await winWith(db, owner, b.id, 100);
    await winWith(db, owner, c.id, 200);
    for (const seen of await timeChecksOf(admin, word))
      await giveTimeCheck(admin, seen, "counts");
    expect(await expectedOf(admin, a)).toEqual({ countedTimeCount: 3, expectedSeconds: 200 });

    await winWith(db, owner, d.id, 9000);
    await giveTimeCheck(admin, (await timeChecksOf(admin, word))[0]!, "counts");
    expect(await expectedOf(admin, a)).toEqual({ countedTimeCount: 4, expectedSeconds: 251 });
  });
});

describe("an Owner's and a Viewer's answers", () => {
  it("carry nothing of a Time check or an Expected time", async () => {
    const word = uniqueWord();
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const { winnie, challenges: [hitless] } = await winnieWith(owner, [
      { game: `Elden Ring ${word}`, spec: "Hitless" },
    ]);
    await winWith(db, owner, hitless.id, 5400);
    await giveTimeCheck(admin, (await timeChecksOf(admin, word))[0]!, "counts");

    const answers = [
      await api(`/api/winnies/${winnie.id}`, { as: owner }),
      await api("/api/winnies", { as: owner }),
      await patchChallenge(owner, hitless.id, { note: "Took a while" }),
      await api(`/api/catalog/win-conditions?${new URLSearchParams({ game: `Elden Ring ${word}`, text: "hit" })}`, { as: owner }),
      await api(shareApiPath(winnie)),
      await api(overlayApiPath(winnie)),
    ];
    for (const answer of answers) {
      expect(answer.status).toBe(200);
      expect(await answer.text()).not.toMatch(/expected|counted|time_?check|won_?at|median/i);
    }
  });
});
