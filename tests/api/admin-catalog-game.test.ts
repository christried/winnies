import type { AdminGame } from "../../shared/utils/admin-catalog";
import type { SignedInOwner } from "../support/owner";
import { describe, expect, it } from "vitest";
import { signInAsAdmin, signInAsOwner } from "../support/owner";
import { api } from "./api";
import { askReview, catalogCounts, createChallenge, deleteChallenge, expectError, expectValidationError, giveReview, listGames, patchChallenge, readAdminGame, suggestWinConditions, uniqueWord, winnieWith } from "./helpers";

// A Game's page in the admin panel (spec #654, #703): its name, Review and spellings, its Variants with their
// Review, and the Review an Admin gives a Variant, with what it does to the Game, the suggestions and the counts.
// The Catalog is one for the whole run, so every test plays Games of its own and reads their counts.

async function listedGame(admin: SignedInOwner, text: string): Promise<AdminGame> {
  const part = await listGames(admin, { text, review: "all" });
  expect(part.rows).toHaveLength(1);
  return part.rows[0]!;
}

describe("a Game's page", () => {
  it("answers its name, Review, spellings with how often, and its Variants, none included, the most played first", async () => {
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

    expect(await readAdminGame(admin, hitless.gameId)).toEqual({
      id: hitless.gameId,
      name: `Elden Ring ${word}`,
      nameFixed: false,
      review: "unreviewed",
      genres: [],
      genresSetBy: "none",
      fitsNoGenre: false,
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
          adminCountable: null,
          countable: false,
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
          adminCountable: null,
          countable: false,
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
          adminCountable: null,
          countable: false,
        },
      ],
    });
  });

  it("keeps a Variant no Challenge points to anymore, played by nobody", async () => {
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const { challenges: [moved] } = await winnieWith(owner, [
      { game: `Celeste ${uniqueWord()}`, spec: "Golden" },
    ]);
    await patchChallenge(owner, moved.id, { spec: "Strawberries" });

    expect((await readAdminGame(admin, moved.gameId)).winConditions.map(({ name, ownerCount, challengeCount }) => ({ name, ownerCount, challengeCount }))).toEqual([
      { name: "Strawberries", ownerCount: 1, challengeCount: 1 },
      { name: "Golden", ownerCount: 0, challengeCount: 0 },
    ]);
  });

  it("answers the 404 for a Game there is none of", async () => {
    const admin = await signInAsAdmin();

    await expectError(await api(`/api/admin/catalog/games/${crypto.randomUUID()}`, { as: admin }), 404, "game-not-found");
  });
});

describe("a Variant's Review", () => {
  it("is set by an Admin, back to Unreviewed too", async () => {
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const { challenges: [hitless] } = await winnieWith(owner, [
      { game: `Elden Ring ${uniqueWord()}`, spec: "Hitless" },
    ]);
    await giveReview(admin, `games/${hitless.gameId}`, "approved");

    for (const review of ["rejected", "approved", "unreviewed"] as const) {
      expect(await giveReview(admin, `win-conditions/${hitless.winConditionId}`, review)).toEqual({
        id: hitless.winConditionId,
        review,
        game: { id: hitless.gameId, review: "approved" },
      });
      expect((await readAdminGame(admin, hitless.gameId)).winConditions[0]!.review).toBe(review);
    }
  });

  it("approves its Game when approved, also a Rejected one, and leaves it be otherwise", async () => {
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const { challenges: [hitless, joke] } = await winnieWith(owner, [
      { game: `Elden Ring ${uniqueWord()}`, spec: "Hitless" },
      { game: `Washing ${uniqueWord()}`, spec: "Load the machine" },
    ]);

    await giveReview(admin, `win-conditions/${hitless.winConditionId}`, "rejected");
    expect((await readAdminGame(admin, hitless.gameId)).review).toBe("unreviewed");
    expect(await giveReview(admin, `win-conditions/${hitless.winConditionId}`, "approved")).toMatchObject({
      game: { id: hitless.gameId, review: "approved" },
    });
    expect((await readAdminGame(admin, hitless.gameId)).review).toBe("approved");

    await giveReview(admin, `games/${joke.gameId}`, "rejected");
    await giveReview(admin, `win-conditions/${joke.winConditionId}`, "approved");
    expect((await readAdminGame(admin, joke.gameId)).review).toBe("approved");
  });

  it("refuses a Review there is none of", async () => {
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const { challenges: [hitless] } = await winnieWith(owner, [
      { game: `Elden Ring ${uniqueWord()}`, spec: "Hitless" },
    ]);

    await expectValidationError(await askReview(admin, `win-conditions/${hitless.winConditionId}`, "maybe"), "review", "invalid");
  });

  it("answers the 404 for a Variant there is none of", async () => {
    const admin = await signInAsAdmin();

    await expectError(await askReview(admin, `win-conditions/${crypto.randomUUID()}`, "approved"), 404, "win-condition-not-found");
  });
});

describe("suggestions and a Variant's Review", () => {
  it("leave out a Rejected Variant, and bring it back once it is not", async () => {
    const word = uniqueWord();
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const { challenges: [joke] } = await winnieWith(owner, [
      { game: `Elden Ring ${word}`, spec: "Load the washing machine" },
      { game: `Elden Ring ${word}`, spec: "Hitless" },
    ]);

    await giveReview(admin, `win-conditions/${joke.winConditionId}`, "rejected");
    expect(await suggestWinConditions(owner, `Elden Ring ${word}`)).toEqual(["Hitless"]);
    expect(await suggestWinConditions(owner, `Elden Ring ${word}`, "load")).toEqual([]);

    await giveReview(admin, `win-conditions/${joke.winConditionId}`, "unreviewed");
    expect(await suggestWinConditions(owner, `Elden Ring ${word}`)).toEqual(["Hitless", "Load the washing machine"]);
  });

  it("leave out a Rejected Game's Variants, which keep their Reviews and come back as they were with the Game", async () => {
    const word = uniqueWord();
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const { challenges: [hitless, joke, bosses] } = await winnieWith(owner, [
      { game: `Elden Ring ${word}`, spec: "Hitless" },
      { game: `Elden Ring ${word}`, spec: "Load the washing machine" },
      { game: `Elden Ring ${word}`, spec: "All bosses" },
    ]);
    await giveReview(admin, `win-conditions/${hitless.winConditionId}`, "approved");
    await giveReview(admin, `win-conditions/${joke.winConditionId}`, "rejected");

    await giveReview(admin, `games/${hitless.gameId}`, "rejected");
    expect(await suggestWinConditions(owner, `Elden Ring ${word}`)).toEqual([]);
    expect(Object.fromEntries((await readAdminGame(admin, hitless.gameId)).winConditions.map(wc => [wc.id, wc.review]))).toEqual({
      [hitless.winConditionId]: "approved",
      [joke.winConditionId]: "rejected",
      [bosses.winConditionId]: "unreviewed",
    });

    await giveReview(admin, `games/${hitless.gameId}`, "approved");
    expect(await suggestWinConditions(owner, `Elden Ring ${word}`)).toEqual(["All bosses", "Hitless"]);
  });
});

describe("the Unreviewed Variants", () => {
  it("are counted on the Game's row, also while the Game is Rejected", async () => {
    const word = uniqueWord();
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const { challenges: [hitless, bosses] } = await winnieWith(owner, [
      { game: `Elden Ring ${word}`, spec: "Hitless" },
      { game: `Elden Ring ${word}`, spec: "All bosses" },
      { game: `Elden Ring ${word}` },
    ]);
    expect((await listedGame(admin, word)).unreviewedWinConditionCount).toBe(3);

    await giveReview(admin, `win-conditions/${hitless.winConditionId}`, "approved");
    await giveReview(admin, `win-conditions/${bosses.winConditionId}`, "rejected");
    expect((await listedGame(admin, word)).unreviewedWinConditionCount).toBe(1);

    await giveReview(admin, `games/${hitless.gameId}`, "rejected");
    expect((await listedGame(admin, word)).unreviewedWinConditionCount).toBe(1);
  });

  it("are counted on the Game's row without those no Challenge points to, listed on its page all the same", async () => {
    const word = uniqueWord();
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const { winnie, challenges: [hitless] } = await winnieWith(owner, [
      { game: `Elden Ring ${word}`, spec: "Hitless" },
      { game: `Elden Ring ${word}`, spec: "All bosses" },
    ]);
    expect((await listedGame(admin, word)).unreviewedWinConditionCount).toBe(2);

    expect((await deleteChallenge(owner, hitless.id)).status).toBe(200);
    expect((await listedGame(admin, word)).unreviewedWinConditionCount).toBe(1);
    expect((await readAdminGame(admin, hitless.gameId)).winConditions.map(({ name, review, challengeCount }) => ({ name, review, challengeCount }))).toEqual([
      { name: "All bosses", review: "unreviewed", challengeCount: 1 },
      { name: "Hitless", review: "unreviewed", challengeCount: 0 },
    ]);

    await createChallenge(owner, winnie.id, { game: `Elden Ring ${word}`, spec: "hitless" });
    expect((await listedGame(admin, word)).unreviewedWinConditionCount).toBe(2);
  });

  it("are counted for the nav without those no Challenge points to, until one points to it again", async () => {
    const word = uniqueWord();
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const { winnie, challenges: [hitless] } = await winnieWith(owner, [
      { game: `Elden Ring ${word}`, spec: "Hitless" },
      { game: `Elden Ring ${word}`, spec: "All bosses" },
    ]);
    const unreviewed = async () => (await catalogCounts(admin, hitless.gameId)).unreviewedWinConditions;
    expect(await unreviewed()).toBe(2);

    expect((await deleteChallenge(owner, hitless.id)).status).toBe(200);
    expect(await unreviewed()).toBe(1);

    await createChallenge(owner, winnie.id, { game: `Elden Ring ${word}`, spec: "Hitless" });
    expect(await unreviewed()).toBe(2);
  });

  it("are counted for the nav, those of a Rejected Game not", async () => {
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const word = uniqueWord();
    const { challenges: [hitless, , joke] } = await winnieWith(owner, [
      { game: `Elden Ring ${word}`, spec: "Hitless" },
      { game: `Elden Ring ${word}`, spec: "All bosses" },
      { game: `Washing ${word}`, spec: "Load the machine" },
    ]);
    const unreviewed = async () => [(await catalogCounts(admin, hitless.gameId)).unreviewedWinConditions, (await catalogCounts(admin, joke.gameId)).unreviewedWinConditions];
    expect(await unreviewed()).toEqual([2, 1]);

    await giveReview(admin, `win-conditions/${hitless.winConditionId}`, "approved");
    expect(await unreviewed()).toEqual([1, 1]);

    await giveReview(admin, `games/${joke.gameId}`, "rejected");
    expect(await unreviewed()).toEqual([1, 0]);

    await giveReview(admin, `games/${joke.gameId}`, "unreviewed");
    expect(await unreviewed()).toEqual([1, 1]);
  });
});
