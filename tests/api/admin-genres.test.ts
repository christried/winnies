import type { AdminGenres } from "../../shared/utils/admin-catalog";
import type { SignedInOwner } from "../support/owner";
import { describe, expect, it } from "vitest";
import { signInAsAdmin, signInAsOwner } from "../support/owner";
import { api } from "./api";
import { expectError, expectValidationError, listGames, readAdminGame, setGenres, uniqueWord, winnieWith } from "./helpers";

// An Admin's Genres of a Game (spec #655 stories 8 to 11 and 14, #711): one to three from Winnies' own list, set by an
// Admin from then on, shown on the Game's page and in the list of Games; handed back to Winnies, the Game has none and
// nobody set them. The Catalog is one for the whole run, so every test plays Games of its own.

/**
 * A fresh Game of the test's own, played by a fresh Owner.
 * @param name the Game's name, made unique
 * @returns its id and the word it was made unique with
 */
async function freshGame(name = "Hollow Knight"): Promise<{ gameId: string; word: string }> {
  const word = uniqueWord();
  const { challenges: [played] } = await winnieWith(await signInAsOwner(), [
    { game: `${name} ${word}` },
  ]);
  return { gameId: played.gameId, word };
}

/**
 * A Game's row in the list of Games, found by its search.
 * @param admin the Admin who reads it
 * @param gameId the Game
 * @param word the word only its name has
 * @returns its row
 */
async function rowOf(admin: SignedInOwner, gameId: string, word: string) {
  return (await listGames(admin, { review: "all", text: word })).rows.find(row => row.id === gameId);
}

describe("a Game's Genres", () => {
  it("are none at first, and nobody set them", async () => {
    const admin = await signInAsAdmin();
    const { gameId, word } = await freshGame();

    expect(await readAdminGame(admin, gameId)).toMatchObject({ genres: [], genresSetBy: "none" });
    expect(await rowOf(admin, gameId, word)).toMatchObject({ genres: [] });
  });

  it("are set by an Admin, one to three, in the list's order, on the Game's page and in the list of Games", async () => {
    const admin = await signInAsAdmin();
    const { gameId, word } = await freshGame();

    const set = await setGenres(admin, gameId, ["soulslike", "action", "rpg"]);
    expect(set.status).toBe(200);
    expect(await set.json()).toEqual({
      id: gameId,
      genres: ["action", "rpg", "soulslike"],
      genresSetBy: "admin",
    } satisfies AdminGenres);
    expect(await readAdminGame(admin, gameId)).toMatchObject({
      genres: ["action", "rpg", "soulslike"],
      genresSetBy: "admin",
    });
    expect(await rowOf(admin, gameId, word)).toMatchObject({
      genres: ["action", "rpg", "soulslike"],
    });

    // Set again, they are the new ones alone
    expect(await (await setGenres(admin, gameId, ["metroidvania"])).json()).toEqual({
      id: gameId,
      genres: ["metroidvania"],
      genresSetBy: "admin",
    } satisfies AdminGenres);
    expect(await rowOf(admin, gameId, word)).toMatchObject({
      genres: ["metroidvania"],
    });
  });

  it("are the Game's own: another Game's stay as they are", async () => {
    const admin = await signInAsAdmin();
    const one = await freshGame();
    const other = await freshGame("Celeste");
    expect((await setGenres(admin, other.gameId, ["platformer"])).status).toBe(200);

    expect((await setGenres(admin, one.gameId, ["metroidvania"])).status).toBe(200);

    expect(await readAdminGame(admin, other.gameId)).toMatchObject({
      genres: ["platformer"],
      genresSetBy: "admin",
    });
  });

  it("are handed back to Winnies: none, and nobody set them", async () => {
    const admin = await signInAsAdmin();
    const { gameId, word } = await freshGame();
    expect((await setGenres(admin, gameId, ["action", "rpg"])).status).toBe(200);

    const handedBack = await setGenres(admin, gameId, null);
    expect(handedBack.status).toBe(200);
    expect(await handedBack.json()).toEqual({ id: gameId, genres: [], genresSetBy: "none" } satisfies AdminGenres);
    expect(await readAdminGame(admin, gameId)).toMatchObject({ genres: [], genresSetBy: "none" });
    expect(await rowOf(admin, gameId, word)).toMatchObject({ genres: [] });
  });

  it("refuse none, more than three, a key not on the list and one listed twice, and nothing is written", async () => {
    const admin = await signInAsAdmin();
    const { gameId } = await freshGame();
    expect((await setGenres(admin, gameId, ["horror"])).status).toBe(200);

    await expectValidationError(await setGenres(admin, gameId, []), "genres", "genres-out-of-range");
    await expectValidationError(await setGenres(admin, gameId, ["action", "rpg", "horror", "puzzle"]), "genres", "genres-out-of-range");
    await expectValidationError(await setGenres(admin, gameId, ["action", "deckbuilder"]), "genres", "invalid");
    await expectValidationError(await setGenres(admin, gameId, ["Action"]), "genres", "invalid");
    await expectValidationError(await setGenres(admin, gameId, ["action", "action"]), "genres", "listed-twice");
    await expectValidationError(await setGenres(admin, gameId, "action"), "genres", "invalid");
    await expectValidationError(await api(`/api/admin/catalog/games/${gameId}/genres`, { as: admin, method: "PUT", json: {} }), "genres", "invalid");

    expect(await readAdminGame(admin, gameId)).toMatchObject({
      genres: ["horror"],
      genresSetBy: "admin",
    });
  });

  it("answer 404 for a Game that is not there", async () => {
    const admin = await signInAsAdmin();
    await expectError(await setGenres(admin, crypto.randomUUID(), ["action"]), 404, "game-not-found");
    await expectError(await setGenres(admin, crypto.randomUUID(), null), 404, "game-not-found");
  });

  it("go with a Game merged away, and the Game kept keeps its own", async () => {
    const admin = await signInAsAdmin();
    const merged = await freshGame("CS2");
    const kept = await freshGame("Counter-Strike 2");
    expect((await setGenres(admin, merged.gameId, ["action"])).status).toBe(200);
    expect((await setGenres(admin, kept.gameId, ["shooter"])).status).toBe(200);

    const merge = await api(`/api/admin/catalog/games/${merged.gameId}/merge`, {
      as: admin,
      method: "POST",
      json: { into: kept.gameId },
    });
    expect(merge.status).toBe(200);

    expect(await readAdminGame(admin, kept.gameId)).toMatchObject({
      genres: ["shooter"],
      genresSetBy: "admin",
    });
  });
});
