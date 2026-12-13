import type { Review, TimeCheckResult } from "../../shared/constants";
import type { AdminCatalogCounts, AdminGameDetail, AdminPart, AdminTimeCheck, AdminTimeCheckGiven, AdminWinCondition } from "../../shared/utils/admin-catalog";
import type { SignedInOwner } from "../support/owner";
import { afterAll, describe, expect, it } from "vitest";
import { createTestDb } from "../support/db";
import { signInAsAdmin, signInAsOwner } from "../support/owner";
import { overlayApiPath, shareApiPath } from "../support/share-address";
import { api } from "./api";
import { confirmReset, countMove, createChallenge, createGauntlet, deleteChallenge, expectError, expectValidationError, lose, patchChallenge, timerAt, uniqueWord, winnieWith } from "./helpers";

// The Time checks (spec #654, #705): every Won Challenge with a time waits for an Admin's check, which lets its time
// count towards its Win Condition's Expected time or not. The Catalog is one for the whole run, so every test plays
// Games of its own and reads the rows of its own word out of the whole list; counts are deltas.

const { db, pool } = createTestDb();
afterAll(() => pool.end());

/**
 * Wins a Challenge with a time, as its Owner: the time banked on its Challenge Timer, then Won.
 * @param owner its Owner
 * @param challengeId the Challenge
 * @param seconds its time
 */
async function winWith(owner: SignedInOwner, challengeId: string, seconds: number) {
  await timerAt(db, challengeId, seconds, null);
  expect((await patchChallenge(owner, challengeId, { status: "won" })).status).toBe(200);
}

/**
 * Un-wins a Challenge, as its Owner.
 * @param owner its Owner
 * @param challengeId the Challenge
 */
async function unwin(owner: SignedInOwner, challengeId: string) {
  expect((await patchChallenge(owner, challengeId, { status: "active" })).status).toBe(200);
}

/**
 * Gives a Game or a Win Condition a Review, as an Admin.
 * @param admin the Admin
 * @param what the Game's or the Win Condition's address in the admin API, with its id
 * @param review the Review
 */
async function review(admin: SignedInOwner, what: string, review: Review) {
  expect((await api(`/api/admin/catalog/${what}`, {
    as: admin,
    method: "PATCH",
    json: { review },
  })).status).toBe(200);
}

/** The number of open Time checks on the nav. */
async function openTimeChecks(admin: SignedInOwner): Promise<number> {
  const response = await api("/api/admin/catalog/counts", { as: admin });
  expect(response.status).toBe(200);
  const counts: AdminCatalogCounts = await response.json();
  return counts.openTimeChecks;
}

/** Every open Time check, read a part at a time, in the list's order. */
async function allTimeChecks(admin: SignedInOwner): Promise<AdminTimeCheck[]> {
  const rows: AdminTimeCheck[] = [];
  let after: string | undefined;
  for (;;) {
    const response = await api(`/api/admin/catalog/time-checks?${new URLSearchParams(after
      ? { after }
      : {})}`, { as: admin });
    expect(response.status).toBe(200);
    const part: AdminPart<AdminTimeCheck> = await response.json();
    rows.push(...part.rows);
    if (!part.more)
      return rows;
    after = part.rows.at(-1)!.id;
  }
}

/**
 * Gives a Time check, for the time and Win Condition the Admin saw.
 * @param admin the Admin
 * @param seen the Time check as the list showed it
 * @param result Counts or Doesn't count
 * @returns the answer
 */
function check(admin: SignedInOwner, seen: Pick<AdminTimeCheck, "id" | "seconds" | "winConditionId">, result: unknown): Promise<Response> {
  return api(`/api/admin/catalog/time-checks/${seen.id}`, {
    as: admin,
    method: "PATCH",
    json: { result, seconds: seen.seconds, winConditionId: seen.winConditionId },
  });
}

/**
 * Gives a Time check and checks it is given.
 * @param admin the Admin
 * @param seen the Time check as the list showed it
 * @param result Counts or Doesn't count
 * @returns the answer
 */
async function give(admin: SignedInOwner, seen: Pick<AdminTimeCheck, "id" | "seconds" | "winConditionId">, result: TimeCheckResult): Promise<AdminTimeCheckGiven> {
  const response = await check(admin, seen, result);
  expect(response.status).toBe(200);
  return response.json();
}

/**
 * A Win Condition as its Game's page shows it.
 * @param admin the Admin
 * @param seen a Challenge of it: its Game's and its Win Condition's ids
 * @param seen.gameId its Game
 * @param seen.winConditionId the Win Condition
 * @returns the Win Condition's row
 */
async function winConditionOf(admin: SignedInOwner, { gameId, winConditionId }: { gameId: string; winConditionId: string }): Promise<AdminWinCondition> {
  const response = await api(`/api/admin/catalog/games/${gameId}`, { as: admin });
  expect(response.status).toBe(200);
  const detail: AdminGameDetail = await response.json();
  return detail.winConditions.find(one => one.id === winConditionId)!;
}

/**
 * What a Win Condition's counted times make, as its Game's page shows it.
 * @param admin the Admin
 * @param seen a Challenge of it: its Game's and its Win Condition's ids
 * @param seen.gameId its Game
 * @param seen.winConditionId the Win Condition
 * @returns how many count, and the Expected time
 */
async function expectedOf(admin: SignedInOwner, seen: { gameId: string; winConditionId: string }) {
  const { countedTimeCount, expectedSeconds } = await winConditionOf(admin, seen);
  return { countedTimeCount, expectedSeconds };
}

/** The open Time checks of a test's own Games, those whose game has its word, in the list's order. */
async function timeChecksOf(admin: SignedInOwner, word: string): Promise<AdminTimeCheck[]> {
  return (await allTimeChecks(admin)).filter(row => row.game.includes(word));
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
    await winWith(owner, hitless.id, 5400);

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
      },
    ]);
  });

  it("name the Game and the Win Condition by an Admin's fixed names (#704)", async () => {
    const word = uniqueWord();
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const { challenges: [hitless] } = await winnieWith(owner, [
      { game: `elden ring ${word}`, spec: "hitless" },
    ]);
    await winWith(owner, hitless.id, 5400);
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

  it("never list one with no time, an Open one, or one of a Rejected Game or Win Condition, until it is approved", async () => {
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
    await winWith(owner, rejectedGame.id, 60);
    await winWith(owner, rejectedWinCondition.id, 120);
    expect((await timeChecksOf(admin, word)).map(row => row.id)).toEqual([rejectedWinCondition.id, rejectedGame.id]);

    await review(admin, `games/${rejectedGame.gameId}`, "rejected");
    await review(admin, `win-conditions/${rejectedWinCondition.winConditionId}`, "rejected");
    expect(await timeChecksOf(admin, word)).toEqual([]);

    await review(admin, `games/${rejectedGame.gameId}`, "approved");
    await review(admin, `win-conditions/${rejectedWinCondition.winConditionId}`, "approved");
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
    await winWith(first, alphaHitless.id, 60);
    await winWith(second, betaSecond.id, 60);
    await winWith(first, alphaNone.id, 60);
    await winWith(first, betaFirst.id, 60);

    expect((await timeChecksOf(admin, word)).map(row => row.id)).toEqual([
      betaSecond.id,
      betaFirst.id,
      alphaHitless.id,
      alphaNone.id,
    ]);
  });

  it("go on after a row the Admin was shown, also once its check is given", async () => {
    const word = uniqueWord();
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const { challenges } = await winnieWith(owner, [
      { game: `Elden Ring ${word}` },
      { game: `Elden Ring ${word}` },
      { game: `Elden Ring ${word}` },
    ]);
    for (const challenge of challenges)
      await winWith(owner, challenge.id, 60);
    const [first, second, third] = await timeChecksOf(admin, word);
    const after = async (row: AdminTimeCheck) => {
      const response = await api(`/api/admin/catalog/time-checks?${new URLSearchParams({ after: row.id })}`, { as: admin });
      expect(response.status).toBe(200);
      const part: AdminPart<AdminTimeCheck> = await response.json();
      return part.rows.slice(0, 2).map(one => one.id);
    };

    expect(await after(first!)).toEqual([second!.id, third!.id]);
    await give(admin, first!, "doesnt-count");
    expect(await after(first!)).toEqual([second!.id, third!.id]);
  });

  it("are counted on the nav", async () => {
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const { challenges: [won] } = await winnieWith(owner, [
      { game: `Celeste ${uniqueWord()}` },
    ]);

    expect(await countMove(() => openTimeChecks(admin), {
      change: () => winWith(owner, won.id, 60),
      undo: () => unwin(owner, won.id),
    })).toBe(1);
  });
});

describe("a Time check", () => {
  it("of Counts lets its time count towards its Win Condition, which has an Expected time from then on, and it waits no more", async () => {
    const word = uniqueWord();
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const { challenges: [hitless] } = await winnieWith(owner, [
      { game: `Elden Ring ${word}`, spec: "Hitless" },
    ]);
    await winWith(owner, hitless.id, 5400);
    const [seen] = await timeChecksOf(admin, word);

    expect(await give(admin, seen!, "counts")).toEqual({
      id: hitless.id,
      result: "counts",
      winCondition: { id: hitless.winConditionId, countedTimeCount: 1, expectedSeconds: 5400 },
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
    await winWith(owner, hitless.id, 3);
    const [seen] = await timeChecksOf(admin, word);

    expect(await give(admin, seen!, "doesnt-count")).toEqual({
      id: hitless.id,
      result: "doesnt-count",
      winCondition: { id: hitless.winConditionId, countedTimeCount: 0, expectedSeconds: null },
    });
    expect(await timeChecksOf(admin, word)).toEqual([]);
    expect(await expectedOf(admin, hitless)).toEqual({ countedTimeCount: 0, expectedSeconds: null });
  });

  it("is refused with a conflict when the Challenge no longer waits with the time and Win Condition the Admin saw", async () => {
    const word = uniqueWord();
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const { challenges: [hitless] } = await winnieWith(owner, [
      { game: `Elden Ring ${word}`, spec: "Hitless" },
    ]);
    await winWith(owner, hitless.id, 600);
    const [seen] = await timeChecksOf(admin, word);

    // Another time
    await unwin(owner, hitless.id);
    await winWith(owner, hitless.id, 700);
    await expectError(await check(admin, seen!, "counts"), 409, "time-check-changed");
    // Another Win Condition
    await expectError(await check(admin, {
      ...seen!,
      seconds: 700,
      winConditionId: crypto.randomUUID(),
    }, "counts"), 409, "time-check-changed");
    // Checked already
    await give(admin, { ...seen!, seconds: 700 }, "doesnt-count");
    await expectError(await check(admin, { ...seen!, seconds: 700 }, "counts"), 409, "time-check-changed");
    // Open, or gone
    await unwin(owner, hitless.id);
    await expectError(await check(admin, { ...seen!, seconds: 700 }, "counts"), 409, "time-check-changed");
    await expectError(await check(admin, {
      ...seen!,
      id: crypto.randomUUID(),
    }, "counts"), 409, "time-check-changed");
    expect(await expectedOf(admin, hitless)).toEqual({ countedTimeCount: 0, expectedSeconds: null });
  });

  it("is refused for anything but Counts or Doesn't count, a time and a Win Condition", async () => {
    const admin = await signInAsAdmin();
    const seen = {
      id: crypto.randomUUID(),
      seconds: 60,
      winConditionId: crypto.randomUUID(),
    };

    await expectValidationError(await check(admin, seen, "maybe"), "result", "invalid");
    await expectValidationError(await check(admin, { ...seen, seconds: 1.5 }, "counts"), "seconds", "invalid");
    await expectValidationError(await check(admin, { ...seen, winConditionId: "nope" }, "counts"), "winConditionId", "invalid-id");
  });

  it("is due again for a Challenge Won again with another time, whose new check replaces its counted time", async () => {
    const word = uniqueWord();
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const { challenges: [hitless] } = await winnieWith(owner, [
      { game: `Elden Ring ${word}`, spec: "Hitless" },
    ]);
    await winWith(owner, hitless.id, 600);
    await give(admin, (await timeChecksOf(admin, word))[0]!, "counts");

    await unwin(owner, hitless.id);
    await winWith(owner, hitless.id, 900);

    const [again] = await timeChecksOf(admin, word);
    expect(again).toMatchObject({ id: hitless.id, seconds: 900 });
    // The time counted is no longer its time
    expect(await expectedOf(admin, hitless)).toEqual({ countedTimeCount: 0, expectedSeconds: null });
    await give(admin, again!, "counts");
    expect(await expectedOf(admin, hitless)).toEqual({ countedTimeCount: 1, expectedSeconds: 900 });
  });

  it("is due again for a Challenge an Owner's edit or an Admin's repair points to another Win Condition", async () => {
    const word = uniqueWord();
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const { challenges: [hitless] } = await winnieWith(owner, [
      { game: `Elden Ring ${word}`, spec: "Hitless" },
    ]);
    await winWith(owner, hitless.id, 600);
    await give(admin, (await timeChecksOf(admin, word))[0]!, "counts");

    expect((await patchChallenge(owner, hitless.id, { spec: "All bosses" })).status).toBe(200);
    const [edited] = await timeChecksOf(admin, word);
    expect(edited).toMatchObject({ id: hitless.id, seconds: 600, winConditionName: "All bosses" });
    expect(await expectedOf(admin, hitless)).toEqual({ countedTimeCount: 0, expectedSeconds: null });
    await give(admin, edited!, "counts");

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
    await winWith(owner, hitless.id, 600);
    await give(admin, (await timeChecksOf(admin, word))[0]!, "counts");

    // The Reset opens it again: its time no longer counts
    await lose(owner, other.id);
    await confirmReset(owner, other.id);
    expect(await expectedOf(admin, hitless)).toEqual({ countedTimeCount: 0, expectedSeconds: null });

    // 600 seconds in Run 1, 300 in Run 2
    await winWith(owner, hitless.id, 900);
    expect(await timeChecksOf(admin, word)).toMatchObject([
      { id: hitless.id, seconds: 300 },
    ]);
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
    await winWith(owner, hitless.id, 600);
    await give(admin, (await timeChecksOf(admin, word))[0]!, "counts");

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
    await winWith(owner, hitless.id, 600);
    await give(admin, (await timeChecksOf(admin, word))[0]!, "counts");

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
    await winWith(owner, first.id, 100);
    await winWith(owner, second.id, 200);
    await winWith(owner, third.id, 300);
    for (const seen of await timeChecksOf(admin, word))
      await give(admin, seen, "counts");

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
    await winWith(owner, a.id, 301);
    await winWith(owner, b.id, 100);
    await winWith(owner, c.id, 200);
    for (const seen of await timeChecksOf(admin, word))
      await give(admin, seen, "counts");
    expect(await expectedOf(admin, a)).toEqual({ countedTimeCount: 3, expectedSeconds: 200 });

    await winWith(owner, d.id, 9000);
    await give(admin, (await timeChecksOf(admin, word))[0]!, "counts");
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
    await winWith(owner, hitless.id, 5400);
    await give(admin, (await timeChecksOf(admin, word))[0]!, "counts");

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
