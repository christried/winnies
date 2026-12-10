import type { SignedInOwner } from "../support/owner";
import { describe, expect, it } from "vitest";
import { signInAsOwner } from "../support/owner";
import { api } from "./api";
import { deleteChallenge, expectError, NOT_SIGNED_IN, uniqueWord, winnieWith } from "./helpers";

// Win Condition suggestions (spec #213, #680): once a Challenge's game matches a Game, the Win Conditions played in that
// Game, the most played first. The Catalog is one for the whole run, so every test plays a game of its own.

/**
 * The Win Condition suggestions for a game and a typed text, as an Owner asks for them.
 * @param owner the Owner who types
 * @param game the game in the Challenge's game field
 * @param text what they typed in the Win Condition field; none asks for the Game's top ones
 * @returns the Win Conditions, in the order the server answers them
 */
async function suggest(owner: SignedInOwner, game: string, text?: string): Promise<string[]> {
  const query = new URLSearchParams({
    game,
    ...(text === undefined
      ? {}
      : { text }),
  });
  const response = await api(`/api/catalog/win-conditions?${query}`, { as: owner });
  expect(response.status).toBe(200);
  return response.json();
}

describe("win condition suggestions", () => {
  it("suggest the Win Conditions of the Game the game text has the key of, and none for an unknown game", async () => {
    const word = uniqueWord();
    const owner = await signInAsOwner();
    await winnieWith(owner, [
      { game: `Pokémon ${word}`, spec: "Nuzlocke" },
      { game: `Elden Ring ${word}`, spec: "No hits" },
    ]);

    expect(await suggest(owner, `Pokémon ${word}`)).toEqual(["Nuzlocke"]);
    expect(await suggest(owner, `  POKEMON  ${word.toUpperCase()} `)).toEqual(["Nuzlocke"]);
    expect(await suggest(owner, `elden-ring ${word}`)).toEqual(["No hits"]);
    // A game is known by its whole key, never by a word's start
    expect(await suggest(owner, `Pokém ${word}`)).toEqual([]);
    expect(await suggest(owner, `Celeste ${word}`)).toEqual([]);
    expect(await suggest(owner, "")).toEqual([]);
  });

  it("filter by the typed text: each typed word starts a word of the Win Condition's key, in any order", async () => {
    const word = uniqueWord();
    const owner = await signInAsOwner();
    await winnieWith(owner, [
      { game: `Hollow Knight ${word}`, spec: "No hits" },
      { game: `Hollow Knight ${word}`, spec: "All bosses, no-hit" },
      { game: `Hollow Knight ${word}`, spec: "Any%" },
    ]);

    expect(await suggest(owner, `Hollow Knight ${word}`, "hits")).toEqual(["No hits"]);
    expect((await suggest(owner, `Hollow Knight ${word}`, "NO")).toSorted()).toEqual(["All bosses, no-hit", "No hits"]);
    expect(await suggest(owner, `Hollow Knight ${word}`, "hit bos")).toEqual(["All bosses, no-hit"]);
    // A word's middle is no word's start
    expect(await suggest(owner, `Hollow Knight ${word}`, "its")).toEqual([]);
    // A text without a key's word filters nothing
    expect(await suggest(owner, `Hollow Knight ${word}`, "  ")).toHaveLength(3);
    // Symbols filter as themselves: no Win Condition is only them, so none
    expect(await suggest(owner, `Hollow Knight ${word}`, "-")).toEqual([]);
    expect(await suggest(owner, `Hollow Knight ${word}`, "%")).toEqual([]);
  });

  it("suggest a Win Condition once for its key, in the spelling most of its Challenges use, a tie going to the oldest", async () => {
    const word = uniqueWord();
    const [first, second] = [await signInAsOwner(), await signInAsOwner()];
    await winnieWith(first, [
      { game: `Celeste ${word}`, spec: "no-hits" },
      { game: `Celeste ${word}`, spec: "Golden" },
      { game: `Celeste ${word}`, spec: "golden " },
    ]);
    await winnieWith(second, [
      { game: `Celeste ${word}`, spec: "No hits" },
      { game: `Celeste ${word}`, spec: " No Hits" },
      { game: `Celeste ${word}`, spec: "No hits" },
    ]);

    expect(await suggest(first, `Celeste ${word}`)).toEqual(["No hits", "Golden"]);
  });

  it("order by distinct Owners, then by Challenges, then alphabetically, and answer at most 8", async () => {
    const word = uniqueWord();
    const game = `Dark Souls ${word}`;
    const [first, second, third] = [await signInAsOwner(), await signInAsOwner(), await signInAsOwner()];
    // One Owner's many Challenges count less than two Owners' one each
    await winnieWith(first, [
      { game, spec: "Many" },
      { game, spec: "Many" },
      { game, spec: "Many" },
      { game, spec: "Busy" },
      { game, spec: "Busy" },
      { game, spec: "Shared" },
      { game, spec: "Wide" },
    ]);
    await winnieWith(second, [
      { game, spec: "Shared" },
      { game, spec: "Wide" },
      { game, spec: "Busy" },
    ]);
    await winnieWith(third, [
      { game, spec: "Wide" },
      // Another Game's Win Conditions are not this one's
      { game: `Dark Souls II ${word}`, spec: "Wide" },
      { game: `Dark Souls II ${word}`, spec: "Elsewhere" },
    ]);
    // Five Win Conditions of one Challenge each, ordered alphabetically
    await winnieWith(third, ["E", "a", "D", "C", "B"].map(letter => ({ game, spec: letter })));

    expect(await suggest(second, game)).toEqual([
      "Wide",
      "Busy",
      "Shared",
      "Many",
      "a",
      "B",
      "C",
      "D",
    ]);
  });

  it("break the last tie alphabetically as a person reads it, whatever the case and the spaces, as the Games do", async () => {
    const word = uniqueWord();
    const owner = await signInAsOwner();
    await winnieWith(owner, ["Zelda", "apex", "ab c", "a bd"].map(spec => ({ game: `Tetris ${word}`, spec })));

    expect(await suggest(owner, `Tetris ${word}`)).toEqual(["a bd", "ab c", "apex", "Zelda"]);
  });

  it("never suggest an empty Win Condition, nor one no Challenge has any more", async () => {
    const word = uniqueWord();
    const owner = await signInAsOwner();
    const { challenges: [, , gone] } = await winnieWith(owner, [
      { game: `Tetris ${word}`, spec: "" },
      { game: `Tetris ${word}`, spec: "   " },
      { game: `Tetris ${word}`, spec: "Gone" },
      { game: `Tetris ${word}`, spec: "Kept" },
    ]);

    expect((await suggest(owner, `Tetris ${word}`)).toSorted()).toEqual(["Gone", "Kept"]);
    expect((await deleteChallenge(owner, gone.id)).status).toBe(200);
    expect(await suggest(owner, `Tetris ${word}`)).toEqual(["Kept"]);
  });

  it("refuse a signed-out request", async () => {
    await expectError(await api("/api/catalog/win-conditions?game=Celeste"), 401, NOT_SIGNED_IN);
  });
});
