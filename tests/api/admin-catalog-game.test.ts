import type { Review } from "../../shared/constants";
import type { AdminCatalogCounts, AdminGame, AdminGameDetail, AdminPart } from "../../shared/utils/admin-catalog";
import type { SignedInOwner } from "../support/owner";
import { describe, expect, it } from "vitest";
import { signInAsAdmin, signInAsOwner } from "../support/owner";
import { api } from "./api";
import { countMove, expectError, expectValidationError, patchChallenge, suggestWinConditions, uniqueWord, winnieWith } from "./helpers";

// A Game's page in the admin panel (spec #654, #703): its name, Review and spellings, its Win Conditions with their
// Review, and the Review an Admin gives a Win Condition, with what it does to the Game, the suggestions and the counts.
// The Catalog is one for the whole run, so every test plays Games of its own; counts are deltas.

async function readGame(admin: SignedInOwner, gameId: string): Promise<AdminGameDetail> {
  const response = await api(`/api/admin/catalog/games/${gameId}`, { as: admin });
  expect(response.status).toBe(200);
  return response.json();
}

function reviewWinCondition(admin: SignedInOwner, winConditionId: string, review: unknown): Promise<Response> {
  return api(`/api/admin/catalog/win-conditions/${winConditionId}`, {
    as: admin,
    method: "PATCH",
    json: { review },
  });
}

async function setWinConditionReview(admin: SignedInOwner, winConditionId: string, review: Review) {
  const response = await reviewWinCondition(admin, winConditionId, review);
  expect(response.status).toBe(200);
  return response.json();
}

async function setGameReview(admin: SignedInOwner, gameId: string, review: Review): Promise<void> {
  const response = await api(`/api/admin/catalog/games/${gameId}`, {
    as: admin,
    method: "PATCH",
    json: { review },
  });
  expect(response.status).toBe(200);
}

async function counts(admin: SignedInOwner): Promise<AdminCatalogCounts> {
  const response = await api("/api/admin/catalog/counts", { as: admin });
  expect(response.status).toBe(200);
  return response.json();
}

async function listedGame(admin: SignedInOwner, text: string): Promise<AdminGame> {
  const response = await api(`/api/admin/catalog/games?${new URLSearchParams({ text, review: "all" })}`, { as: admin });
  expect(response.status).toBe(200);
  const part: AdminPart<AdminGame> = await response.json();
  expect(part.rows).toHaveLength(1);
  return part.rows[0]!;
}

describe("a Game's page", () => {
  it("answers its name, Review, spellings with how often, and its Win Conditions, none included, the most played first", async () => {
    const word = uniqueWord();
    const admin = await signInAsAdmin();
    const [first, second] = [await signInAsOwner(), await signInAsOwner()];
    const { challenges: [hitless] } = await winnieWith(first, [
      { game: `Elden Ring ${word}`, spec: "Hitless" },
      { game: `  elden ring ${word} `, spec: "hitless " },
      { game: `Elden Ring ${word}` },
      { game: `Elden-Ring ${word}`, spec: "All bosses" },
    ]);
    const { challenges: [none] } = await winnieWith(second, [
      { game: `Elden Ring ${word}` },
      { game: `Elden Ring ${word}`, spec: "Hitless" },
    ]);

    expect(await readGame(admin, hitless.gameId)).toEqual({
      id: hitless.gameId,
      name: `Elden Ring ${word}`,
      nameFixed: false,
      review: "unreviewed",
      spellings: [
        { spelling: `Elden Ring ${word}`, challengeCount: 4 },
        { spelling: `elden ring ${word}`, challengeCount: 1 },
        { spelling: `Elden-Ring ${word}`, challengeCount: 1 },
      ],
      winConditions: [
        {
          id: hitless.winConditionId,
          name: "Hitless",
          nameFixed: false,
          review: "unreviewed",
          ownerCount: 2,
          challengeCount: 3,
          countedTimeCount: 0,
          medianSeconds: null,
          adminExpectedSeconds: null,
          expectedSeconds: null,
        },
        {
          id: none.winConditionId,
          name: "",
          nameFixed: false,
          review: "unreviewed",
          ownerCount: 2,
          challengeCount: 2,
          countedTimeCount: 0,
          medianSeconds: null,
          adminExpectedSeconds: null,
          expectedSeconds: null,
        },
        {
          id: expect.any(String),
          name: "All bosses",
          nameFixed: false,
          review: "unreviewed",
          ownerCount: 1,
          challengeCount: 1,
          countedTimeCount: 0,
          medianSeconds: null,
          adminExpectedSeconds: null,
          expectedSeconds: null,
        },
      ],
    });
  });

  it("keeps a Win Condition no Challenge points to anymore, played by nobody", async () => {
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const { challenges: [moved] } = await winnieWith(owner, [
      { game: `Celeste ${uniqueWord()}`, spec: "Golden" },
    ]);
    await patchChallenge(owner, moved.id, { spec: "Strawberries" });

    expect((await readGame(admin, moved.gameId)).winConditions.map(({ name, ownerCount, challengeCount }) => ({ name, ownerCount, challengeCount }))).toEqual([
      { name: "Strawberries", ownerCount: 1, challengeCount: 1 },
      { name: "Golden", ownerCount: 0, challengeCount: 0 },
    ]);
  });

  it("answers the 404 for a Game there is none of", async () => {
    const admin = await signInAsAdmin();

    await expectError(await api(`/api/admin/catalog/games/${crypto.randomUUID()}`, { as: admin }), 404, "game-not-found");
  });
});

describe("a Win Condition's Review", () => {
  it("is set by an Admin, back to Unreviewed too", async () => {
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const { challenges: [hitless] } = await winnieWith(owner, [
      { game: `Elden Ring ${uniqueWord()}`, spec: "Hitless" },
    ]);
    await setGameReview(admin, hitless.gameId, "approved");

    for (const review of ["rejected", "approved", "unreviewed"] as const) {
      expect(await setWinConditionReview(admin, hitless.winConditionId, review)).toEqual({
        id: hitless.winConditionId,
        review,
        game: { id: hitless.gameId, review: "approved" },
      });
      expect((await readGame(admin, hitless.gameId)).winConditions[0]!.review).toBe(review);
    }
  });

  it("approves its Game when approved, also a Rejected one, and leaves it be otherwise", async () => {
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const { challenges: [hitless, joke] } = await winnieWith(owner, [
      { game: `Elden Ring ${uniqueWord()}`, spec: "Hitless" },
      { game: `Washing ${uniqueWord()}`, spec: "Load the machine" },
    ]);

    await setWinConditionReview(admin, hitless.winConditionId, "rejected");
    expect((await readGame(admin, hitless.gameId)).review).toBe("unreviewed");
    expect(await setWinConditionReview(admin, hitless.winConditionId, "approved")).toMatchObject({
      game: { id: hitless.gameId, review: "approved" },
    });
    expect((await readGame(admin, hitless.gameId)).review).toBe("approved");

    await setGameReview(admin, joke.gameId, "rejected");
    await setWinConditionReview(admin, joke.winConditionId, "approved");
    expect((await readGame(admin, joke.gameId)).review).toBe("approved");
  });

  it("refuses a Review there is none of", async () => {
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const { challenges: [hitless] } = await winnieWith(owner, [
      { game: `Elden Ring ${uniqueWord()}`, spec: "Hitless" },
    ]);

    await expectValidationError(await reviewWinCondition(admin, hitless.winConditionId, "maybe"), "review", "invalid");
  });

  it("answers the 404 for a Win Condition there is none of", async () => {
    const admin = await signInAsAdmin();

    await expectError(await reviewWinCondition(admin, crypto.randomUUID(), "approved"), 404, "win-condition-not-found");
  });
});

describe("suggestions and a Win Condition's Review", () => {
  it("leave out a Rejected Win Condition, and bring it back once it is not", async () => {
    const word = uniqueWord();
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const { challenges: [joke] } = await winnieWith(owner, [
      { game: `Elden Ring ${word}`, spec: "Load the washing machine" },
      { game: `Elden Ring ${word}`, spec: "Hitless" },
    ]);

    await setWinConditionReview(admin, joke.winConditionId, "rejected");
    expect(await suggestWinConditions(owner, `Elden Ring ${word}`)).toEqual(["Hitless"]);
    expect(await suggestWinConditions(owner, `Elden Ring ${word}`, "load")).toEqual([]);

    await setWinConditionReview(admin, joke.winConditionId, "unreviewed");
    expect(await suggestWinConditions(owner, `Elden Ring ${word}`)).toEqual(["Hitless", "Load the washing machine"]);
  });

  it("leave out a Rejected Game's Win Conditions, which keep their Reviews and come back as they were with the Game", async () => {
    const word = uniqueWord();
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const { challenges: [hitless, joke, bosses] } = await winnieWith(owner, [
      { game: `Elden Ring ${word}`, spec: "Hitless" },
      { game: `Elden Ring ${word}`, spec: "Load the washing machine" },
      { game: `Elden Ring ${word}`, spec: "All bosses" },
    ]);
    await setWinConditionReview(admin, hitless.winConditionId, "approved");
    await setWinConditionReview(admin, joke.winConditionId, "rejected");

    await setGameReview(admin, hitless.gameId, "rejected");
    expect(await suggestWinConditions(owner, `Elden Ring ${word}`)).toEqual([]);
    expect(Object.fromEntries((await readGame(admin, hitless.gameId)).winConditions.map(wc => [wc.id, wc.review]))).toEqual({
      [hitless.winConditionId]: "approved",
      [joke.winConditionId]: "rejected",
      [bosses.winConditionId]: "unreviewed",
    });

    await setGameReview(admin, hitless.gameId, "approved");
    expect(await suggestWinConditions(owner, `Elden Ring ${word}`)).toEqual(["All bosses", "Hitless"]);
  });
});

describe("the Unreviewed Win Conditions", () => {
  it("are counted on the Game's row, none while the Game is Rejected", async () => {
    const word = uniqueWord();
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const { challenges: [hitless, bosses] } = await winnieWith(owner, [
      { game: `Elden Ring ${word}`, spec: "Hitless" },
      { game: `Elden Ring ${word}`, spec: "All bosses" },
      { game: `Elden Ring ${word}` },
    ]);
    expect((await listedGame(admin, word)).unreviewedWinConditionCount).toBe(3);

    await setWinConditionReview(admin, hitless.winConditionId, "approved");
    await setWinConditionReview(admin, bosses.winConditionId, "rejected");
    expect((await listedGame(admin, word)).unreviewedWinConditionCount).toBe(1);

    await setGameReview(admin, hitless.gameId, "rejected");
    expect((await listedGame(admin, word)).unreviewedWinConditionCount).toBe(0);
  });

  it("are counted for the nav, those of a Rejected Game not", async () => {
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const { challenges: [hitless, , joke] } = await winnieWith(owner, [
      { game: `Elden Ring ${uniqueWord()}`, spec: "Hitless" },
      { game: `Elden Ring ${uniqueWord()}`, spec: "All bosses" },
      { game: `Washing ${uniqueWord()}`, spec: "Load the machine" },
    ]);
    const unreviewed = async () => (await counts(admin)).unreviewedWinConditions;

    expect(await countMove(unreviewed, {
      change: () => setWinConditionReview(admin, hitless.winConditionId, "approved"),
      undo: () => setWinConditionReview(admin, hitless.winConditionId, "unreviewed"),
    })).toBe(-1);
    expect(await countMove(unreviewed, {
      change: () => setGameReview(admin, joke.gameId, "rejected"),
      undo: () => setGameReview(admin, joke.gameId, "unreviewed"),
    })).toBe(-1);
  });
});
