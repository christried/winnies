import type { SignedInOwner } from "../support/owner";
import { describe, expect, it } from "vitest";
import { signInAsOwner } from "../support/owner";
import { api } from "./api";
import { createChallenge, createWinnie, deleteChallenge, expectError, NOT_SIGNED_IN, uniqueWord, winnieWith } from "./helpers";

// Game suggestions (spec #213, #679): while an Owner types a Challenge's game, the Games whose words start with what
// they typed, the most played first. The Catalog is one for the whole run, so every test types a word of its own.

/**
 * The suggestions for a typed text, as an Owner asks for them.
 * @param owner the Owner who types
 * @param text what they typed
 * @returns the Games' names, in the order the server answers them
 */
async function suggest(owner: SignedInOwner, text: string): Promise<string[]> {
  const response = await api(`/api/catalog/games?text=${encodeURIComponent(text)}`, { as: owner });
  expect(response.status).toBe(200);
  return response.json();
}

describe("game suggestions", () => {
  it("suggest the Games a word of whose key starts with the typed text's key, by their names", async () => {
    const word = uniqueWord();
    const owner = await signInAsOwner();
    await winnieWith(owner, [
      { game: `Counter-Strike ${word}` },
      { game: `Elden Ring ${word}` },
      { game: `Pokémon ${word}` },
    ]);

    expect(await suggest(owner, `${word} count`)).toEqual([`Counter-Strike ${word}`]);
    expect(await suggest(owner, `${word} STRIKE`)).toEqual([`Counter-Strike ${word}`]);
    expect(await suggest(owner, `${word} ring`)).toEqual([`Elden Ring ${word}`]);
    expect(await suggest(owner, `${word} pokem`)).toEqual([`Pokémon ${word}`]);
    // A word's middle is no word's start
    expect(await suggest(owner, `${word} ike`)).toEqual([]);
    expect(await suggest(owner, word.slice(1))).toEqual([]);
  });

  it("with several typed words, each starts a word of the key, in any order", async () => {
    const word = uniqueWord();
    const owner = await signInAsOwner();
    await winnieWith(owner, [
      { game: `Dark Souls ${word}` },
      { game: `Dark Pictures ${word}` },
      { game: `Souls of Light ${word}` },
    ]);

    expect(await suggest(owner, `${word.slice(0, 5)} s dark`)).toEqual([`Dark Souls ${word}`]);
    expect((await suggest(owner, `dark ${word}`)).toSorted()).toEqual([`Dark Pictures ${word}`, `Dark Souls ${word}`]);
    expect(await suggest(owner, `${word} light dark`)).toEqual([]);
  });

  it("order by distinct Owners, then by Challenges, then by name, and answer at most 8", async () => {
    const word = uniqueWord();
    const [first, second, third] = [await signInAsOwner(), await signInAsOwner(), await signInAsOwner()];
    // One Owner's many Challenges count less than two Owners' one each
    await winnieWith(first, [
      { game: `${word} Many` },
      { game: `${word} Many` },
      { game: `${word} Many` },
      { game: `${word} Busy` },
      { game: `${word} Busy` },
      { game: `${word} Shared` },
      { game: `${word} Wide` },
    ]);
    await winnieWith(second, [
      { game: `${word} Shared` },
      { game: `${word} Wide` },
      { game: `${word} Busy` },
    ]);
    await winnieWith(third, [
      { game: `${word} Wide` },
    ]);
    // Five Games of one Challenge each, ordered by their names
    await winnieWith(third, ["E", "A", "D", "C", "B"].map(letter => ({ game: `${word} ${letter}` })));

    expect(await suggest(second, word)).toEqual([
      `${word} Wide`,
      `${word} Busy`,
      `${word} Shared`,
      `${word} Many`,
      `${word} A`,
      `${word} B`,
      `${word} C`,
      `${word} D`,
    ]);
  });

  it("break the last tie alphabetically as a person reads it, whatever the case and the spaces, as the Win Conditions do", async () => {
    const word = uniqueWord();
    const owner = await signInAsOwner();
    await winnieWith(owner, ["Zelda", "apex", "ab c", "a bd"].map(name => ({ game: `${word} ${name}` })));

    expect(await suggest(owner, word)).toEqual([
      `${word} a bd`,
      `${word} ab c`,
      `${word} apex`,
      `${word} Zelda`,
    ]);
  });

  it("leave out a Game without Challenges", async () => {
    const word = uniqueWord();
    const owner = await signInAsOwner();
    const winnie = await createWinnie(owner);
    const gone = await createChallenge(owner, winnie.id, { game: `Gone ${word}` });
    await createChallenge(owner, winnie.id, { game: `Kept ${word}` });

    expect((await suggest(owner, word)).toSorted()).toEqual([`Gone ${word}`, `Kept ${word}`]);
    expect((await deleteChallenge(owner, gone.id)).status).toBe(200);
    expect(await suggest(owner, word)).toEqual([`Kept ${word}`]);
  });

  it("answer nothing for a text without a key's word", async () => {
    const owner = await signInAsOwner();

    expect(await suggest(owner, "")).toEqual([]);
    expect(await suggest(owner, "   ")).toEqual([]);
  });

  it("refuse a signed-out request", async () => {
    await expectError(await api("/api/catalog/games?text=dark"), 401, NOT_SIGNED_IN);
  });
});
