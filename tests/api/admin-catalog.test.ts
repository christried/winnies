import type { AdminGame } from "../../shared/utils/admin-catalog";
import type { SignedInOwner } from "../support/owner";
import { describe, expect, it } from "vitest";
import { signInAsAdmin, signInAsOwner } from "../support/owner";
import { api } from "./api";
import { askCatalogCounts, askReview, catalogCounts, createChallenge, createWinnie, deleteChallenge, expectError, expectValidationError, giveReview, listGames, readAdminPage, suggestGames, suggestWinConditions, uniqueWord, winnieWith } from "./helpers";

// The admin panel's Catalog (spec #654, #702): the Games with their Review, listed filtered, searched and by relevance in
// pages of 10, 25 or 50 (#832), the Review an Admin gives them, and the count of Unreviewed Games for the nav. The Catalog is one for the
// whole run, so every test searches a word of its own and reads the counts of its own Games.

/** The names a page lists, in its order. */
async function namesOf(admin: SignedInOwner, query: { review?: string; text?: string; page?: string; size?: string }): Promise<string[]> {
  return (await listGames(admin, query)).rows.map(row => row.name);
}

describe("the admin panel's list of Games", () => {
  it("lists the Games a word of which starts with the searched words, each with its name, Review, Owners and Challenges", async () => {
    const word = uniqueWord();
    const admin = await signInAsAdmin();
    const [first, second] = [await signInAsOwner(), await signInAsOwner()];
    const { challenges: [strike] } = await winnieWith(first, [
      { game: `Counter-Strike ${word}` },
      { game: `counter strike ${word}`, spec: "Win a match" },
      { game: `Elden Ring ${word}` },
    ]);
    await winnieWith(second, [
      { game: `Counter-Strike ${word}` },
    ]);

    expect((await listGames(admin, { text: `${word} strike` })).rows).toEqual([
      {
        id: strike.gameId,
        name: `Counter-Strike ${word}`,
        review: "unreviewed",
        ownerCount: 2,
        challengeCount: 3,
        unreviewedWinConditionCount: 2,
        genres: [],
        fitsNoGenre: false,
      },
    ]);
    expect(await namesOf(admin, { text: `${word} STRI cOuNt` })).toEqual([`Counter-Strike ${word}`]);
    expect(await namesOf(admin, { text: `${word} ring` })).toEqual([`Elden Ring ${word}`]);
    // A word's middle is no word's start
    expect(await namesOf(admin, { text: `${word} ike` })).toEqual([]);
  });

  it("orders by distinct Owners, then by Challenges, then by name", async () => {
    const word = uniqueWord();
    const admin = await signInAsAdmin();
    const [first, second, third] = [await signInAsOwner(), await signInAsOwner(), await signInAsOwner()];
    await winnieWith(first, [
      { game: `${word} Many` },
      { game: `${word} Many` },
      { game: `${word} Many` },
      { game: `${word} Shared` },
      { game: `${word} Busy` },
      { game: `${word} Busy` },
      { game: `${word} Beta` },
      { game: `${word} Alpha` },
    ]);
    await winnieWith(second, [
      { game: `${word} Shared` },
      { game: `${word} Busy` },
    ]);
    await winnieWith(third, [
      { game: `${word} Shared` },
    ]);

    expect(await namesOf(admin, { text: word })).toEqual([
      `${word} Shared`,
      `${word} Busy`,
      `${word} Many`,
      `${word} Alpha`,
      `${word} Beta`,
    ]);
  });

  it("shows the Unreviewed Games at first, and filters by each Review or none", async () => {
    const word = uniqueWord();
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const { challenges: [approved, rejected] } = await winnieWith(owner, [
      { game: `${word} Approved` },
      { game: `${word} Rejected` },
      { game: `${word} Waiting` },
    ]);
    await giveReview(admin, `games/${approved.gameId}`, "approved");
    await giveReview(admin, `games/${rejected.gameId}`, "rejected");

    expect(await namesOf(admin, { text: word })).toEqual([`${word} Waiting`]);
    expect(await namesOf(admin, { text: word, review: "unreviewed" })).toEqual([`${word} Waiting`]);
    expect(await namesOf(admin, { text: word, review: "approved" })).toEqual([`${word} Approved`]);
    expect(await namesOf(admin, { text: word, review: "rejected" })).toEqual([`${word} Rejected`]);
    expect((await listGames(admin, { text: word, review: "all" })).rows.map(row => [row.name, row.review])).toEqual([
      [`${word} Approved`, "approved"],
      [`${word} Rejected`, "rejected"],
      [`${word} Waiting`, "unreviewed"],
    ]);
  });

  // Spec #808 stories 1, 2, 5 and 6 (#832)
  it("answers a page of 10, 25 or 50 with the total, the filter and the search over every page", async () => {
    const word = uniqueWord();
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const games = Array.from({ length: 27 }, (_, index) => `${word} ${String(index).padStart(2, "0")}`);
    for (const part of [
      games.slice(0, 14),
      games.slice(14),
    ]) {
      const winnie = await createWinnie(owner);
      for (const game of part)
        await createChallenge(owner, winnie.id, { game });
    }

    // 10 at first
    const first = await readAdminPage<AdminGame>(admin, "/api/admin/catalog/games", { text: word });
    expect(first.rows.map(row => row.name)).toEqual(games.slice(0, 10));
    expect(first).toMatchObject({ total: 27, page: 1 });
    expect(await listGames(admin, { text: word, size: "10", page: "3" })).toMatchObject({ total: 27, page: 3 });
    expect(await namesOf(admin, { text: word, size: "10", page: "3" })).toEqual(games.slice(20));
    expect(await namesOf(admin, { text: word, size: "25", page: "2" })).toEqual(games.slice(25));
    expect(await namesOf(admin, { text: word, size: "50" })).toEqual(games);
    // One past the end is the last page
    expect(await listGames(admin, { text: word, size: "25", page: "9" })).toMatchObject({ total: 27, page: 2 });

    // A Review takes the Game out of the Unreviewed on every page: the next one moves up into page 1
    await giveReview(admin, `games/${first.rows[0]!.id}`, "approved");
    const last = (await listGames(admin, { text: word, size: "10", page: "3" })).rows.at(-1)!;
    await giveReview(admin, `games/${last.id}`, "approved");
    expect(await listGames(admin, { text: word, size: "10" })).toMatchObject({ total: 25, page: 1 });
    expect(await namesOf(admin, { text: word, size: "10" })).toEqual(games.slice(1, 11));
    expect(await namesOf(admin, { text: word, size: "10", page: "3" })).toEqual(games.slice(21, 26));
    expect(await listGames(admin, { text: word, review: "approved", size: "10" })).toMatchObject({ total: 2, page: 1 });
    expect(await namesOf(admin, { text: word, review: "approved", size: "10" })).toEqual([games[0], games[26]]);
  });

  it("refuses a page size or a page there is none of", async () => {
    const admin = await signInAsAdmin();

    for (const query of [
      "size=20",
      "size=0",
      "page=0",
      "page=-1",
      "page=two",
    ])
      await expectError(await api(`/api/admin/catalog/games?${query}`, { as: admin }), 400, "invalid");
  });

  it("lists nothing for a search nobody played", async () => {
    const admin = await signInAsAdmin();

    expect(await listGames(admin, {
      text: uniqueWord(),
      review: "all",
    })).toEqual({ rows: [], total: 0, page: 1 });
  });

  it("refuses a Review filter there is none of", async () => {
    const admin = await signInAsAdmin();

    const body = await expectError(await api("/api/admin/catalog/games?review=maybe", { as: admin }), 400, "invalid");
    expect(body.data).toMatchObject({
      fieldErrors: {
        review: ["invalid"],
      },
    });
  });
});

describe("the counts of what waits in the Catalog", () => {
  it("of one Game count only what of that Game waits, and the whole Catalog's hold it", async () => {
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const word = uniqueWord();
    const { challenges: [elden, , celeste] } = await winnieWith(owner, [
      { game: `Elden Ring ${word}`, spec: "Hitless" },
      { game: `Elden Ring ${word}`, spec: "All bosses" },
      { game: `Celeste ${word}`, spec: "Any%" },
    ]);

    expect(await catalogCounts(admin, elden.gameId)).toEqual({ unreviewedGames: 1, unreviewedWinConditions: 2, openTimeChecks: 0 });
    expect(await catalogCounts(admin, celeste.gameId)).toEqual({ unreviewedGames: 1, unreviewedWinConditions: 1, openTimeChecks: 0 });
    const response = await askCatalogCounts(admin);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      unreviewedGames: expect.toSatisfy((count: number) => count >= 2),
      unreviewedWinConditions: expect.toSatisfy((count: number) => count >= 3),
      openTimeChecks: expect.any(Number),
    });
  });

  it("refuses a Game that is no id", async () => {
    const admin = await signInAsAdmin();

    const body = await expectError(await askCatalogCounts(admin, { game: "nope" }), 400, "invalid");
    expect(body.data).toMatchObject({
      fieldErrors: {
        game: ["invalid-id"],
      },
    });
  });
});

describe("a Game's Review", () => {
  it("is set by an Admin, back to Unreviewed too", async () => {
    const word = uniqueWord();
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const { challenges: [elden] } = await winnieWith(owner, [
      { game: `Elden Ring ${word}` },
    ]);

    expect(await giveReview(admin, `games/${elden.gameId}`, "approved")).toEqual({ id: elden.gameId, review: "approved" });
    expect((await listGames(admin, { text: word, review: "all" })).rows[0]!.review).toBe("approved");
    await giveReview(admin, `games/${elden.gameId}`, "rejected");
    expect((await listGames(admin, { text: word, review: "all" })).rows[0]!.review).toBe("rejected");
    await giveReview(admin, `games/${elden.gameId}`, "unreviewed");
    expect((await listGames(admin, { text: word, review: "all" })).rows[0]!.review).toBe("unreviewed");
  });

  it("refuses a Review there is none of", async () => {
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const { challenges: [elden] } = await winnieWith(owner, [
      { game: `Elden Ring ${uniqueWord()}` },
    ]);

    await expectValidationError(await askReview(admin, `games/${elden.gameId}`, "maybe"), "review", "invalid");
  });

  it("answers the 404 for a Game there is none of", async () => {
    const admin = await signInAsAdmin();

    await expectError(await askReview(admin, `games/${crypto.randomUUID()}`, "approved"), 404, "game-not-found");
  });

  it("is followed by the count of Unreviewed Games", async () => {
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const { challenges: [one, two] } = await winnieWith(owner, [
      { game: `One ${uniqueWord()}` },
      { game: `Two ${uniqueWord()}` },
    ]);
    const unreviewed = async () => [(await catalogCounts(admin, one.gameId)).unreviewedGames, (await catalogCounts(admin, two.gameId)).unreviewedGames];
    expect(await unreviewed()).toEqual([1, 1]);

    await giveReview(admin, `games/${one.gameId}`, "approved");
    await giveReview(admin, `games/${two.gameId}`, "rejected");
    expect(await unreviewed()).toEqual([0, 0]);

    await giveReview(admin, `games/${one.gameId}`, "unreviewed");
    expect(await unreviewed()).toEqual([1, 0]);
  });
});

describe("suggestions and the Review", () => {
  it("leave out a Rejected Game, and keep the order of Approved and Unreviewed alike", async () => {
    const word = uniqueWord();
    const admin = await signInAsAdmin();
    const [first, second] = [await signInAsOwner(), await signInAsOwner()];
    const { challenges: [wide, , narrow] } = await winnieWith(first, [
      { game: `${word} Wide` },
      { game: `${word} Joke` },
      { game: `${word} Narrow` },
    ]);
    const { challenges: [joke] } = await winnieWith(second, [
      { game: `${word} Joke` },
      { game: `${word} Wide` },
    ]);
    expect(await suggestGames(first, word)).toEqual([`${word} Joke`, `${word} Wide`, `${word} Narrow`]);

    await giveReview(admin, `games/${joke.gameId}`, "rejected");
    await giveReview(admin, `games/${narrow.gameId}`, "approved");

    expect(await suggestGames(first, word)).toEqual([`${word} Wide`, `${word} Narrow`]);

    // Approving it again brings it back where it was
    await giveReview(admin, `games/${joke.gameId}`, "approved");
    await giveReview(admin, `games/${wide.gameId}`, "unreviewed");
    expect(await suggestGames(first, word)).toEqual([`${word} Joke`, `${word} Wide`, `${word} Narrow`]);
  });

  it("leave out the Variants of a Rejected Game", async () => {
    const word = uniqueWord();
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const { challenges: [joke] } = await winnieWith(owner, [
      { game: `Washing ${word}`, spec: "Load the machine" },
      { game: `Washing ${word}`, spec: "Fold it all" },
    ]);
    expect(await suggestWinConditions(owner, `Washing ${word}`)).toEqual(["Fold it all", "Load the machine"]);

    await giveReview(admin, `games/${joke.gameId}`, "rejected");

    expect(await suggestWinConditions(owner, `Washing ${word}`)).toEqual([]);
    expect(await suggestWinConditions(owner, `Washing ${word}`, "load")).toEqual([]);

    await giveReview(admin, `games/${joke.gameId}`, "unreviewed");
    expect(await suggestWinConditions(owner, `Washing ${word}`)).toEqual(["Fold it all", "Load the machine"]);
  });

  it("let an Owner add a Challenge with a Rejected game as always, its text as typed", async () => {
    const word = uniqueWord();
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const { challenges: [joke] } = await winnieWith(owner, [
      { game: `Washing ${word}` },
    ]);
    await giveReview(admin, `games/${joke.gameId}`, "rejected");

    const winnie = await createWinnie(owner);
    const added = await createChallenge(owner, winnie.id, { game: `  WASHING ${word} `, spec: "Load it" });

    expect(added.game).toBe(`  WASHING ${word} `);
    expect(added.gameId).toBe(joke.gameId);
    expect(await suggestGames(owner, word)).toEqual([]);
  });
});

describe("a Game no Challenge points to", () => {
  it("is left out of the list until a Challenge points to it again", async () => {
    const word = uniqueWord();
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const { winnie, challenges: [elden] } = await winnieWith(owner, [
      { game: `Elden Ring ${word}` },
    ]);
    const listed = async () => (await listGames(admin, { text: word, review: "all" })).rows.map(row => row.id);

    expect((await deleteChallenge(owner, elden.id)).status).toBe(200);
    expect(await listed()).toEqual([]);

    const again = await createChallenge(owner, winnie.id, { game: `elden ring ${word}` });
    expect(again.gameId).toBe(elden.gameId);
    expect(await listed()).toEqual([elden.gameId]);
  });

  it("is left out of the count of Unreviewed Games until a Challenge points to it again", async () => {
    const word = uniqueWord();
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const { winnie, challenges: [elden] } = await winnieWith(owner, [
      { game: `Elden Ring ${word}` },
    ]);
    const unreviewed = async () => (await catalogCounts(admin, elden.gameId)).unreviewedGames;
    expect(await unreviewed()).toBe(1);

    expect((await deleteChallenge(owner, elden.id)).status).toBe(200);
    expect(await unreviewed()).toBe(0);

    await createChallenge(owner, winnie.id, { game: `Elden Ring ${word}` });
    expect(await unreviewed()).toBe(1);
  });
});
