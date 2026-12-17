import type { SuggestionAnswer, SurpriseEntry } from "../../shared/utils/surprise";
import type { SignedInOwner } from "../support/owner";
import { describe, expect, it } from "vitest";
import { signInAsAdmin, signInAsOwner } from "../support/owner";
import { api } from "./api";
import { catalogued, createWinnie, expectError, expectValidationError, winnieWith } from "./helpers";

// A Suggestion on the server (spec #849 stories 33–41, #860): one Challenge for a Winnie, drawn from the Surprise's pool
// of the chosen Genres, never a Game the Winnie has. The Catalog is one for the whole run, so a test draws from a Genre
// no other test file gives a Game of the pool, and makes its own Games.

/** No other test file gives a Game of the pool this Genre. */
const ADVENTURE = ["adventure"];
/** Nor this one, which the pool never has (the Surprise's tests draw nothing from it too). */
const EMPTY = ["sandbox"];

function askSuggestion(owner: SignedInOwner | undefined, winnieId: string, body: unknown): Promise<Response> {
  return api(`/api/winnies/${winnieId}/suggestion`, { as: owner, method: "POST", json: body });
}

async function suggest(owner: SignedInOwner, winnieId: string, body: { genres?: string[]; last?: string } = {}): Promise<SurpriseEntry | null> {
  const response = await askSuggestion(owner, winnieId, body);
  expect(response.status).toBe(200);
  const answer: SuggestionAnswer = await response.json();
  expect(Object.keys(answer)).toEqual(["entry"]);
  return answer.entry;
}

describe("a Suggestion", () => {
  it("is never a Game of the Winnie, honours the Genres, and leaves out the one shown last while another is left", async () => {
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const had = await catalogued(admin, "Monkey Island", { winCondition: "Any%", genres: ADVENTURE });
    await catalogued(admin, "Monkey Island", { of: had, winCondition: "No hints" });
    const first = await catalogued(admin, "Grim Fandango", { winCondition: "Any%", genres: ADVENTURE });
    const second = await catalogued(admin, "Day of the Tentacle", { winCondition: "Any%", genres: ADVENTURE });
    // Of another Genre only
    const other = await catalogued(admin, "Tetris", {
      winCondition: "40 lines",
      genres: ["puzzle"],
    });
    // The Winnie has the Game, with a Variant of its own: none of the Game's Variants comes
    const { winnie } = await winnieWith(owner, [
      { game: had.game, spec: "Blindfolded" },
    ]);

    const seen = new Set<string>();
    let last: SurpriseEntry | null = null;
    for (let roll = 0; roll < 12; roll++) {
      const entry: SurpriseEntry | null = await suggest(owner, winnie.id, {
        genres: ADVENTURE,
        ...(last && { last: last.id }),
      });
      expect(entry).not.toBeNull();
      expect(entry!.genres).toContain("adventure");
      expect(entry!.game).not.toBe(had.game);
      expect(entry!.id).not.toBe(other.winConditionId);
      expect(entry!.id).not.toBe(last?.id);
      seen.add(entry!.id);
      last = entry;
    }
    expect([...seen].sort()).toEqual(expect.arrayContaining([first.winConditionId, second.winConditionId].sort()));
  });

  it("answers the entry as the Surprise does: its names, Genres and Target, never a time or a count of Owners", async () => {
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    await catalogued(admin, "Broken Sword", { winCondition: "Any%", genres: ADVENTURE });
    const winnie = await createWinnie(owner, "Keys");

    const entry = await suggest(owner, winnie.id, { genres: ADVENTURE });

    expect(entry && Object.keys(entry).sort()).toEqual([
      "game",
      "genres",
      "id",
      "target",
      "winCondition",
    ]);
  });

  it("is none on an empty pool", async () => {
    const owner = await signInAsOwner();
    const winnie = await createWinnie(owner, "Empty");

    expect(await suggest(owner, winnie.id, { genres: EMPTY })).toBeNull();
  });

  it("draws from every Genre without any chosen", async () => {
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    await catalogued(admin, "Loom", { winCondition: "Any%", genres: ADVENTURE });
    const winnie = await createWinnie(owner, "Anything");

    for (let roll = 0; roll < 3; roll++)
      expect(await suggest(owner, winnie.id)).not.toBeNull();
  });

  it("refuses another Owner's Winnie, unknown Genres, a last that is no id, and nobody signed in", async () => {
    const owner = await signInAsOwner();
    const winnie = await createWinnie(owner, "Mine");

    await expectError(await askSuggestion(await signInAsOwner(), winnie.id, {}), 403, "not-your-winnie");
    await expectValidationError(await askSuggestion(owner, winnie.id, {
      genres: ["polka"],
    }), "genres", "invalid");
    await expectValidationError(await askSuggestion(owner, winnie.id, { last: "nope" }), "last", "invalid-id");
    await expectError(await askSuggestion(undefined, winnie.id, {}), 401, "not-signed-in");
  });
});
