import type { AdminGame, AdminPart, AdminWinCondition } from "../../shared/utils/admin-catalog";
import type { SignedInOwner } from "../support/owner";
import { afterAll, describe, expect, it } from "vitest";
import { createTestDb } from "../support/db";
import { signInAsAdmin, signInAsOwner } from "../support/owner";
import { api } from "./api";
import { createChallenge, deleteChallenge, expectError, expectValidationError, giveReview, giveTimeCheck, patchChallenge, readAdminGame, readChallenges, suggestGames, suggestWinConditions, timeChecksOf, uniqueWord, winnieWith, winWith } from "./helpers";

// An Admin merges two Games that are one, or two Win Conditions of a Game (spec #654 stories 14, 23 to 27, 35 and 36,
// #707): what was the merged one's leads to the one kept, which keeps its name, Review and Admin's Expected time, its
// counted times and given Time checks joining it, and no Challenge's text changes. The Catalog is one for the whole run,
// so every test plays Games of its own.

const { db, pool } = createTestDb();
afterAll(() => pool.end());

const HOUR = 3600;

async function listGames(admin: SignedInOwner, text: string): Promise<AdminGame[]> {
  const response = await api(`/api/admin/catalog/games?${new URLSearchParams({ text, review: "all" })}`, { as: admin });
  expect(response.status).toBe(200);
  const part: AdminPart<AdminGame> = await response.json();
  return part.rows;
}

function mergeGame(admin: SignedInOwner, gameId: string, into: unknown): Promise<Response> {
  return api(`/api/admin/catalog/games/${gameId}/merge`, {
    as: admin,
    method: "POST",
    json: { into },
  });
}

function mergeWinCondition(admin: SignedInOwner, winConditionId: string, into: unknown): Promise<Response> {
  return api(`/api/admin/catalog/win-conditions/${winConditionId}/merge`, {
    as: admin,
    method: "POST",
    json: { into },
  });
}

async function setExpectedTime(admin: SignedInOwner, winConditionId: string, seconds: number) {
  expect((await api(`/api/admin/catalog/win-conditions/${winConditionId}/expected-time`, {
    as: admin,
    method: "PUT",
    json: { seconds },
  })).status).toBe(200);
}

async function fixName(admin: SignedInOwner, what: string, name: string) {
  expect((await api(`/api/admin/catalog/${what}/name`, {
    as: admin,
    method: "PUT",
    json: { name },
  })).status).toBe(200);
}

/** A Game's Win Conditions as its page shows them, by name: what a merge keeps of each. */
async function winConditionsOf(admin: SignedInOwner, gameId: string) {
  return (await readAdminGame(admin, gameId)).winConditions.map(({ id, name, review, challengeCount, countedTimeCount, adminExpectedSeconds, expectedSeconds }: AdminWinCondition) => ({
    id,
    name,
    review,
    challengeCount,
    countedTimeCount,
    adminExpectedSeconds,
    expectedSeconds,
  }));
}

/** Wins a Challenge with a time, and gives its Time check as the Admin. */
async function checked(admin: SignedInOwner, owner: SignedInOwner, word: string, challengeId: string, seconds: number, result: "counts" | "doesnt-count") {
  await winWith(db, owner, challengeId, seconds);
  const seen = (await timeChecksOf(admin, word)).find(row => row.id === challengeId);
  await giveTimeCheck(admin, seen!, result);
}

describe("merging a Game into another", () => {
  it("points its Challenges there with their texts unchanged, leads its spelling typed later there, and leaves it in no list", async () => {
    const word = uniqueWord();
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const { winnie, challenges: [variant, kept] } = await winnieWith(owner, [
      { game: `CS2 ${word}`, spec: "Hitless" },
      { game: `Counter-Strike 2 ${word}` },
    ]);

    const merged = await mergeGame(admin, variant.gameId, kept.gameId);
    expect(merged.status).toBe(200);
    expect(await merged.json()).toEqual({ id: kept.gameId, name: `Counter-Strike 2 ${word}` });

    expect((await readChallenges(owner, winnie.id)).map(({ id, game, spec, gameId, winConditionId }) => ({
      id,
      game,
      spec,
      gameId,
      winConditionId,
    }))).toEqual([
      {
        id: variant.id,
        game: `CS2 ${word}`,
        spec: "Hitless",
        gameId: kept.gameId,
        winConditionId: variant.winConditionId,
      },
      {
        id: kept.id,
        game: `Counter-Strike 2 ${word}`,
        spec: "",
        gameId: kept.gameId,
        winConditionId: kept.winConditionId,
      },
    ]);
    const later = await createChallenge(owner, winnie.id, { game: `cs2 ${word}`, spec: "hitless" });
    expect(later).toMatchObject({ gameId: kept.gameId, winConditionId: variant.winConditionId });

    expect(await suggestGames(owner, `cs2 ${word}`)).toEqual([`Counter-Strike 2 ${word}`]);
    expect(await suggestGames(owner, word)).toEqual([`Counter-Strike 2 ${word}`]);
    expect(await suggestWinConditions(owner, `CS2 ${word}`)).toEqual(["Hitless"]);
    expect((await listGames(admin, word)).map(({ id }) => id)).toEqual([kept.gameId]);
    expect((await winConditionsOf(admin, kept.gameId)).map(({ id }) => id).sort()).toEqual([variant.winConditionId, kept.winConditionId].sort());
    await expectError(await api(`/api/admin/catalog/games/${variant.gameId}`, { as: admin }), 404, "game-not-found");
  });

  it("keeps the kept Game's name and Review, also once the merged one's spelling has the most Challenges", async () => {
    const word = uniqueWord();
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const { winnie, challenges: [kept, variant] } = await winnieWith(owner, [
      { game: `Counter-Strike 2 ${word}` },
      { game: `CS2 ${word}` },
      { game: `CS2 ${word}` },
    ]);
    await giveReview(admin, `games/${kept.gameId}`, "approved");
    await giveReview(admin, `games/${variant.gameId}`, "rejected");
    await fixName(admin, `games/${variant.gameId}`, `CS 2 ${word}`);

    expect((await mergeGame(admin, variant.gameId, kept.gameId)).status).toBe(200);
    await winnieWith(await signInAsOwner(), [
      { game: `CS2 ${word}` },
    ]);

    // The name it showed is held as fixed from now on: clearing it is the Admin's choice
    expect(await readAdminGame(admin, kept.gameId)).toMatchObject({
      name: `Counter-Strike 2 ${word}`,
      nameFixed: true,
      review: "approved",
      spellings: [
        { spelling: `CS2 ${word}`, challengeCount: 3 },
        { spelling: `Counter-Strike 2 ${word}`, challengeCount: 1 },
      ],
    });
    expect(await suggestGames(owner, `cs ${word}`)).toEqual([`Counter-Strike 2 ${word}`]);
    // The merged Game's fixed spelling leads to the kept one too
    expect((await createChallenge(owner, winnie.id, { game: `cs 2 ${word}` })).gameId).toBe(kept.gameId);
  });

  it("keeps an Admin's name of the kept Game", async () => {
    const word = uniqueWord();
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const { challenges: [kept, variant] } = await winnieWith(owner, [
      { game: `Counter Strike 2 ${word}` },
      { game: `CS2 ${word}` },
    ]);
    await fixName(admin, `games/${kept.gameId}`, `Counter-Strike 2 ${word}`);

    expect(await (await mergeGame(admin, variant.gameId, kept.gameId)).json()).toEqual({ id: kept.gameId, name: `Counter-Strike 2 ${word}` });
    expect(await readAdminGame(admin, kept.gameId)).toMatchObject({ name: `Counter-Strike 2 ${word}`, nameFixed: true });
  });

  it("joins Win Conditions that read the same, the kept Game's keeping its name, Review and Expected time, and brings the others along", async () => {
    const word = uniqueWord();
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const { winnie, challenges: [keptHitless, keptNone, variantHitless, , allBosses] } = await winnieWith(owner, [
      { game: `Counter-Strike 2 ${word}`, spec: "Hitless" },
      { game: `Counter-Strike 2 ${word}` },
      { game: `CS2 ${word}`, spec: "hitless " },
      { game: `CS2 ${word}` },
      { game: `CS2 ${word}`, spec: "All bosses" },
    ]);
    await winnieWith(await signInAsOwner(), [
      { game: `CS2 ${word}`, spec: "HITLESS" },
    ]);
    await giveReview(admin, `win-conditions/${keptHitless.winConditionId}`, "approved");
    await setExpectedTime(admin, keptHitless.winConditionId, HOUR);
    await giveReview(admin, `win-conditions/${variantHitless.winConditionId}`, "rejected");
    await setExpectedTime(admin, variantHitless.winConditionId, 2 * HOUR);
    await giveReview(admin, `win-conditions/${allBosses.winConditionId}`, "approved");
    await setExpectedTime(admin, allBosses.winConditionId, 3 * HOUR);

    expect((await mergeGame(admin, variantHitless.gameId, keptHitless.gameId)).status).toBe(200);

    expect(await winConditionsOf(admin, keptHitless.gameId)).toEqual([
      {
        id: keptHitless.winConditionId,
        name: "Hitless",
        review: "approved",
        challengeCount: 3,
        countedTimeCount: 0,
        adminExpectedSeconds: HOUR,
        expectedSeconds: HOUR,
      },
      {
        id: keptNone.winConditionId,
        name: "",
        review: "unreviewed",
        challengeCount: 2,
        countedTimeCount: 0,
        adminExpectedSeconds: null,
        expectedSeconds: null,
      },
      {
        id: allBosses.winConditionId,
        name: "All bosses",
        review: "approved",
        challengeCount: 1,
        countedTimeCount: 0,
        adminExpectedSeconds: 3 * HOUR,
        expectedSeconds: 3 * HOUR,
      },
    ]);
    expect((await readChallenges(owner, winnie.id)).map(({ spec, winConditionId }) => ({ spec, winConditionId }))).toEqual([
      { spec: "Hitless", winConditionId: keptHitless.winConditionId },
      { spec: "", winConditionId: keptNone.winConditionId },
      { spec: "hitless ", winConditionId: keptHitless.winConditionId },
      { spec: "", winConditionId: keptNone.winConditionId },
      { spec: "All bosses", winConditionId: allBosses.winConditionId },
    ]);
    await expectError(await api(`/api/admin/catalog/win-conditions/${variantHitless.winConditionId}`, {
      as: admin,
      method: "PATCH",
      json: { review: "approved" },
    }), 404, "win-condition-not-found");

    expect(await createChallenge(owner, winnie.id, { game: `cs2 ${word}`, spec: "hitless" })).toMatchObject({ winConditionId: keptHitless.winConditionId });
    expect(await createChallenge(owner, winnie.id, { game: `cs2 ${word}` })).toMatchObject({ winConditionId: keptNone.winConditionId });
    expect(await createChallenge(owner, winnie.id, { game: `cs2 ${word}`, spec: "all bosses" })).toMatchObject({ winConditionId: allBosses.winConditionId });
    expect(await suggestWinConditions(owner, `CS2 ${word}`)).toEqual(["Hitless", "All bosses"]);
  });

  it("brings along the counted times and given Time checks, so nothing waits again and they count where they are", async () => {
    const word = uniqueWord();
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const { challenges: [kept, counted, notCounted, deleted, allBosses] } = await winnieWith(owner, [
      { game: `Counter-Strike 2 ${word}`, spec: "Hitless" },
      { game: `CS2 ${word}`, spec: "Hitless" },
      { game: `CS2 ${word}`, spec: "Hitless" },
      { game: `CS2 ${word}`, spec: "Hitless" },
      { game: `CS2 ${word}`, spec: "All bosses" },
    ]);
    await checked(admin, owner, word, kept.id, 300, "counts");
    await checked(admin, owner, word, counted.id, 600, "counts");
    await checked(admin, owner, word, notCounted.id, 1200, "doesnt-count");
    await checked(admin, owner, word, deleted.id, 900, "counts");
    await checked(admin, owner, word, allBosses.id, 120, "counts");
    expect((await deleteChallenge(owner, deleted.id)).status).toBe(200);
    expect(await timeChecksOf(admin, word)).toEqual([]);

    expect((await mergeGame(admin, counted.gameId, kept.gameId)).status).toBe(200);

    expect(await timeChecksOf(admin, word)).toEqual([]);
    expect(await winConditionsOf(admin, kept.gameId)).toMatchObject([
      { id: kept.winConditionId, countedTimeCount: 3, expectedSeconds: 600 },
      { id: allBosses.winConditionId, countedTimeCount: 1, expectedSeconds: 120 },
    ]);

    // Won again with the same time after an un-win, the moved check still holds
    expect((await patchChallenge(owner, counted.id, { status: "active" })).status).toBe(200);
    expect((await winConditionsOf(admin, kept.gameId))[0]).toMatchObject({ countedTimeCount: 2, expectedSeconds: 600 });
    expect((await patchChallenge(owner, counted.id, { status: "won" })).status).toBe(200);
    expect(await timeChecksOf(admin, word)).toEqual([]);
    expect((await winConditionsOf(admin, kept.gameId))[0]).toMatchObject({ countedTimeCount: 3, expectedSeconds: 600 });
  });

  it("is refused into itself, and for a Game there is none of, changing nothing", async () => {
    const word = uniqueWord();
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const { challenges: [game] } = await winnieWith(owner, [
      { game: `Counter-Strike 2 ${word}` },
    ]);

    await expectError(await mergeGame(admin, game.gameId, game.gameId), 409, "merge-into-itself");
    await expectError(await mergeGame(admin, game.gameId, crypto.randomUUID()), 404, "game-not-found");
    await expectError(await mergeGame(admin, crypto.randomUUID(), game.gameId), 404, "game-not-found");
    await expectValidationError(await mergeGame(admin, game.gameId, "nope"), "into", "invalid-id");

    expect(await readAdminGame(admin, game.gameId)).toMatchObject({ name: `Counter-Strike 2 ${word}`, nameFixed: false });
    expect((await listGames(admin, word)).map(({ id }) => id)).toEqual([game.gameId]);
  });
});

describe("merging a Win Condition into another of its Game", () => {
  it("points its Challenges there with their texts unchanged, leads its spelling typed later there, and keeps the other's name, Review and Expected time", async () => {
    const word = uniqueWord();
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const game = `Hollow Knight ${word}`;
    const { winnie, challenges: [kept, variant] } = await winnieWith(owner, [
      { game, spec: "Hitless" },
      { game, spec: "No hit" },
      { game, spec: "no hit" },
    ]);
    await checked(admin, owner, word, kept.id, 300, "counts");
    await checked(admin, owner, word, variant.id, 900, "counts");
    await giveReview(admin, `win-conditions/${kept.winConditionId}`, "approved");
    await setExpectedTime(admin, kept.winConditionId, HOUR);
    await giveReview(admin, `win-conditions/${variant.winConditionId}`, "rejected");
    await setExpectedTime(admin, variant.winConditionId, 2 * HOUR);

    const merged = await mergeWinCondition(admin, variant.winConditionId, kept.winConditionId);
    expect(merged.status).toBe(200);
    expect(await merged.json()).toEqual({ id: kept.winConditionId, name: "Hitless" });

    expect((await readChallenges(owner, winnie.id)).map(({ spec, winConditionId }) => ({ spec, winConditionId }))).toEqual([
      { spec: "Hitless", winConditionId: kept.winConditionId },
      { spec: "No hit", winConditionId: kept.winConditionId },
      { spec: "no hit", winConditionId: kept.winConditionId },
    ]);
    expect(await createChallenge(owner, winnie.id, { game, spec: "NO HIT" })).toMatchObject({ winConditionId: kept.winConditionId });
    await winnieWith(await signInAsOwner(), [
      { game, spec: "No hit" },
    ]);

    expect(await timeChecksOf(admin, word)).toEqual([]);
    expect((await readAdminGame(admin, kept.gameId)).winConditions).toEqual([
      expect.objectContaining({
        id: kept.winConditionId,
        name: "Hitless",
        nameFixed: true,
        review: "approved",
        challengeCount: 5,
        countedTimeCount: 2,
        medianSeconds: 600,
        adminExpectedSeconds: HOUR,
        expectedSeconds: HOUR,
      }),
    ]);
    expect(await suggestWinConditions(owner, game, "no")).toEqual(["Hitless"]);
  });

  it("is refused into itself, into another Game's, with \"no Win Condition\", and for one there is none of", async () => {
    const word = uniqueWord();
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const { challenges: [hitless, none, otherGame] } = await winnieWith(owner, [
      { game: `Hollow Knight ${word}`, spec: "Hitless" },
      { game: `Hollow Knight ${word}` },
      { game: `Celeste ${word}`, spec: "Hitless" },
    ]);

    await expectError(await mergeWinCondition(admin, hitless.winConditionId, hitless.winConditionId), 409, "merge-into-itself");
    await expectError(await mergeWinCondition(admin, hitless.winConditionId, otherGame.winConditionId), 409, "merge-across-games");
    await expectError(await mergeWinCondition(admin, hitless.winConditionId, none.winConditionId), 409, "no-win-condition-merge");
    await expectError(await mergeWinCondition(admin, none.winConditionId, hitless.winConditionId), 409, "no-win-condition-merge");
    await expectError(await mergeWinCondition(admin, hitless.winConditionId, crypto.randomUUID()), 404, "win-condition-not-found");
    await expectError(await mergeWinCondition(admin, crypto.randomUUID(), hitless.winConditionId), 404, "win-condition-not-found");
    await expectValidationError(await mergeWinCondition(admin, hitless.winConditionId, "nope"), "into", "invalid-id");

    expect((await winConditionsOf(admin, hitless.gameId)).map(({ id, name }) => ({ id, name }))).toEqual([
      { id: none.winConditionId, name: "" },
      { id: hitless.winConditionId, name: "Hitless" },
    ]);
    expect((await winConditionsOf(admin, otherGame.gameId)).map(({ id }) => id)).toEqual([otherGame.winConditionId]);
  });
});
