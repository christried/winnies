import type { Review } from "../../shared/constants";
import type { AdminCatalogCounts, AdminGame, AdminPart } from "../../shared/utils/admin-catalog";
import type { SignedInOwner } from "../support/owner";
import { describe, expect, it } from "vitest";
import { signInAsAdmin, signInAsOwner } from "../support/owner";
import { api } from "./api";
import { createChallenge, createWinnie, expectError, expectValidationError, suggestGames, suggestWinConditions, uniqueWord, winnieWith } from "./helpers";

// The admin panel's Catalog (spec #654, #702): the Games with their Review, listed filtered, searched and by relevance in
// parts of 50, the Review an Admin gives them, and the count of Unreviewed Games for the nav. The Catalog is one for the
// whole run, so every test searches a word of its own; the count is a delta, taken while nothing else changes it.

/** Asks for a part of the list of Games and checks it is answered. */
async function listGames(admin: SignedInOwner, query: { review?: string; text?: string; after?: string } = {}): Promise<AdminPart<AdminGame>> {
  const response = await api(`/api/admin/catalog/games?${new URLSearchParams(query)}`, { as: admin });
  expect(response.status).toBe(200);
  return response.json();
}

/** The names a part lists, in its order. */
async function namesOf(admin: SignedInOwner, query: { review?: string; text?: string; after?: string }): Promise<string[]> {
  return (await listGames(admin, query)).rows.map(row => row.name);
}

function reviewGame(admin: SignedInOwner, gameId: string, review: unknown): Promise<Response> {
  return api(`/api/admin/catalog/games/${gameId}`, {
    as: admin,
    method: "PATCH",
    json: { review },
  });
}

async function setReview(admin: SignedInOwner, gameId: string, review: Review): Promise<void> {
  const response = await reviewGame(admin, gameId, review);
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ id: gameId, review });
}

async function unreviewedGames(admin: SignedInOwner): Promise<number> {
  const response = await api("/api/admin/catalog/counts", { as: admin });
  expect(response.status).toBe(200);
  const counts: AdminCatalogCounts = await response.json();
  return counts.unreviewedGames;
}

/**
 * How a write moves the count of Unreviewed Games. Other test files make Games all the while, which only ever adds
 * to the count; a reading another file's Game slipped into is taken again.
 * @param admin who reads the count
 * @param write the change, and its undo for a reading to take again
 * @param write.change the change whose move is measured
 * @param write.undo what puts the count back as it was before the change
 * @returns the move
 */
async function countMove(admin: SignedInOwner, { change, undo }: { change: () => Promise<void>; undo: () => Promise<void> }): Promise<number> {
  let move = Number.NaN;
  for (let attempt = 0; attempt < 10; attempt++) {
    const before = await unreviewedGames(admin);
    await change();
    const after = await unreviewedGames(admin);
    await undo();
    const back = await unreviewedGames(admin);
    move = after - before;
    // Nothing else moved it while this one measured: the undo moved it back exactly
    if (back === before)
      return move;
  }
  return move;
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
    await setReview(admin, approved.gameId, "approved");
    await setReview(admin, rejected.gameId, "rejected");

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

  it("answers 50 at a time, and the next part after the last row shown, missing none a Review took out meanwhile", async () => {
    const word = uniqueWord();
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const games = Array.from({ length: 55 }, (_, index) => `${word} ${String(index).padStart(2, "0")}`);
    for (const part of [
      games.slice(0, 30),
      games.slice(30),
    ]) {
      const winnie = await createWinnie(owner);
      for (const game of part)
        await createChallenge(owner, winnie.id, { game });
    }

    const first = await listGames(admin, { text: word });
    expect(first.rows.map(row => row.name)).toEqual(games.slice(0, 50));
    expect(first.more).toBe(true);

    // Approving a shown row takes it out of the Unreviewed: the next part still starts after the last row shown
    await setReview(admin, first.rows[0]!.id, "approved");
    await setReview(admin, first.rows[49]!.id, "approved");
    const next = await listGames(admin, { text: word, after: first.rows[49]!.id });
    expect(next.rows.map(row => row.name)).toEqual(games.slice(50));
    expect(next.more).toBe(false);
  });

  it("lists nothing for a search nobody played", async () => {
    const admin = await signInAsAdmin();

    expect(await listGames(admin, {
      text: uniqueWord(),
      review: "all",
    })).toEqual({ rows: [], more: false });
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

describe("a Game's Review", () => {
  it("is set by an Admin, back to Unreviewed too", async () => {
    const word = uniqueWord();
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const { challenges: [elden] } = await winnieWith(owner, [
      { game: `Elden Ring ${word}` },
    ]);

    await setReview(admin, elden.gameId, "approved");
    expect((await listGames(admin, { text: word, review: "all" })).rows[0]!.review).toBe("approved");
    await setReview(admin, elden.gameId, "rejected");
    expect((await listGames(admin, { text: word, review: "all" })).rows[0]!.review).toBe("rejected");
    await setReview(admin, elden.gameId, "unreviewed");
    expect((await listGames(admin, { text: word, review: "all" })).rows[0]!.review).toBe("unreviewed");
  });

  it("refuses a Review there is none of", async () => {
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const { challenges: [elden] } = await winnieWith(owner, [
      { game: `Elden Ring ${uniqueWord()}` },
    ]);

    await expectValidationError(await reviewGame(admin, elden.gameId, "maybe"), "review", "invalid");
  });

  it("answers the 404 for a Game there is none of", async () => {
    const admin = await signInAsAdmin();

    await expectError(await reviewGame(admin, crypto.randomUUID(), "approved"), 404, "game-not-found");
  });

  it("is followed by the count of Unreviewed Games", async () => {
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const { challenges: [one, two] } = await winnieWith(owner, [
      { game: `One ${uniqueWord()}` },
      { game: `Two ${uniqueWord()}` },
    ]);

    expect(await countMove(admin, {
      change: async () => {
        await setReview(admin, one.gameId, "approved");
        await setReview(admin, two.gameId, "rejected");
      },
      undo: async () => {
        await setReview(admin, one.gameId, "unreviewed");
        await setReview(admin, two.gameId, "unreviewed");
      },
    })).toBe(-2);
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

    await setReview(admin, joke.gameId, "rejected");
    await setReview(admin, narrow.gameId, "approved");

    expect(await suggestGames(first, word)).toEqual([`${word} Wide`, `${word} Narrow`]);

    // Approving it again brings it back where it was
    await setReview(admin, joke.gameId, "approved");
    await setReview(admin, wide.gameId, "unreviewed");
    expect(await suggestGames(first, word)).toEqual([`${word} Joke`, `${word} Wide`, `${word} Narrow`]);
  });

  it("leave out the Win Conditions of a Rejected Game", async () => {
    const word = uniqueWord();
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const { challenges: [joke] } = await winnieWith(owner, [
      { game: `Washing ${word}`, spec: "Load the machine" },
      { game: `Washing ${word}`, spec: "Fold it all" },
    ]);
    expect(await suggestWinConditions(owner, `Washing ${word}`)).toEqual(["Fold it all", "Load the machine"]);

    await setReview(admin, joke.gameId, "rejected");

    expect(await suggestWinConditions(owner, `Washing ${word}`)).toEqual([]);
    expect(await suggestWinConditions(owner, `Washing ${word}`, "load")).toEqual([]);

    await setReview(admin, joke.gameId, "unreviewed");
    expect(await suggestWinConditions(owner, `Washing ${word}`)).toEqual(["Fold it all", "Load the machine"]);
  });

  it("let an Owner add a Challenge with a Rejected game as always, its text as typed", async () => {
    const word = uniqueWord();
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const { challenges: [joke] } = await winnieWith(owner, [
      { game: `Washing ${word}` },
    ]);
    await setReview(admin, joke.gameId, "rejected");

    const winnie = await createWinnie(owner);
    const added = await createChallenge(owner, winnie.id, { game: `  WASHING ${word} `, spec: "Load it" });

    expect(added.game).toBe(`  WASHING ${word} `);
    expect(added.gameId).toBe(joke.gameId);
    expect(await suggestGames(owner, word)).toEqual([]);
  });
});
