import type { AdminGameDetail } from "../../shared/utils/admin-catalog";
import type { SignedInOwner } from "../support/owner";
import { describe, expect, it } from "vitest";
import { signInAsAdmin, signInAsOwner } from "../support/owner";
import { api } from "./api";
import { createChallenge, expectError, expectValidationError, readChallenges, suggestGames, suggestWinConditions, uniqueWord, winnieWith } from "./helpers";

// An Admin fixes a Game's or a Win Condition's name (spec #654 stories 18 to 22, 34 and 40, #704): the name holds
// against the majority, is what the Catalog answers, leads what is typed later to its record, and can be cleared. No
// Challenge's text changes. The Catalog is one for the whole run, so every test plays Games of its own.

async function readGame(admin: SignedInOwner, gameId: string): Promise<AdminGameDetail> {
  const response = await api(`/api/admin/catalog/games/${gameId}`, { as: admin });
  expect(response.status).toBe(200);
  return response.json();
}

function nameGame(admin: SignedInOwner, gameId: string, name: unknown): Promise<Response> {
  return api(`/api/admin/catalog/games/${gameId}/name`, {
    as: admin,
    method: "PUT",
    json: { name },
  });
}

function nameWinCondition(admin: SignedInOwner, winConditionId: string, name: unknown): Promise<Response> {
  return api(`/api/admin/catalog/win-conditions/${winConditionId}/name`, {
    as: admin,
    method: "PUT",
    json: { name },
  });
}

describe("fixing a Game's name", () => {
  it("holds against a new majority, is what the suggestions answer, and clears back to the majority's", async () => {
    const word = uniqueWord();
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const { challenges: [typo] } = await winnieWith(owner, [
      { game: `Elden Rign ${word}` },
    ]);

    const fixed = await nameGame(admin, typo.gameId, `  Elden Ring ${word} `);
    expect(fixed.status).toBe(200);
    expect(await fixed.json()).toEqual({ id: typo.gameId, name: `Elden Ring ${word}`, nameFixed: true });

    // More Challenges spelled the old way: the majority stays the typo, the Admin's name holds
    await winnieWith(await signInAsOwner(), [
      { game: `Elden Rign ${word}` },
      { game: `elden rign ${word}` },
    ]);
    expect(await readGame(admin, typo.gameId)).toMatchObject({ name: `Elden Ring ${word}`, nameFixed: true });
    expect(await suggestGames(owner, `rign ${word}`)).toEqual([`Elden Ring ${word}`]);

    const cleared = await nameGame(admin, typo.gameId, null);
    expect(cleared.status).toBe(200);
    expect(await cleared.json()).toEqual({ id: typo.gameId, name: `Elden Rign ${word}`, nameFixed: false });
    expect(await suggestGames(owner, word)).toEqual([`Elden Rign ${word}`]);
  });
});

describe("a fixed Game's spelling", () => {
  it("leads a Challenge typed later to the Game, and is refused when it leads to another Game", async () => {
    const word = uniqueWord();
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const { winnie, challenges: [typo, other] } = await winnieWith(owner, [
      { game: `Elden Rign ${word}` },
      { game: `Dark Souls ${word}` },
    ]);
    expect((await nameGame(admin, typo.gameId, `Elden Ring ${word}`)).status).toBe(200);

    const later = await createChallenge(owner, winnie.id, { game: `elden ring ${word}` });
    expect(later.gameId).toBe(typo.gameId);

    // Another way of writing the Game's own key is no conflict
    expect((await nameGame(admin, typo.gameId, `ELDEN-RIGN ${word}`)).status).toBe(200);

    const taken = await expectError(await nameGame(admin, other.gameId, `elden  ring ${word}`), 409, "game-name-taken");
    expect(taken.data).toMatchObject({ name: `ELDEN-RIGN ${word}` });
    expect(await readGame(admin, other.gameId)).toMatchObject({ name: `Dark Souls ${word}`, nameFixed: false });
  });
});

describe("fixing a Win Condition's name", () => {
  it("holds against a new majority, is what the suggestions answer, and clears back to the majority's", async () => {
    const word = uniqueWord();
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const game = `Hollow Knight ${word}`;
    const { challenges: [typo] } = await winnieWith(owner, [
      { game, spec: "Hitlss" },
    ]);

    const fixed = await nameWinCondition(admin, typo.winConditionId, " Hitless ");
    expect(fixed.status).toBe(200);
    expect(await fixed.json()).toEqual({ id: typo.winConditionId, name: "Hitless", nameFixed: true });

    await winnieWith(await signInAsOwner(), [
      { game, spec: "Hitlss" },
      { game, spec: "hitlss" },
    ]);
    const { winConditions } = await readGame(admin, typo.gameId);
    expect(winConditions).toContainEqual(expect.objectContaining({ id: typo.winConditionId, name: "Hitless", nameFixed: true }));
    expect(await suggestWinConditions(owner, game)).toEqual(["Hitless"]);

    const cleared = await nameWinCondition(admin, typo.winConditionId, null);
    expect(await cleared.json()).toEqual({ id: typo.winConditionId, name: "Hitlss", nameFixed: false });
    expect(await suggestWinConditions(owner, game)).toEqual(["Hitlss"]);
  });

  it("leads a Challenge typed later to it within its Game, and is refused when it leads to another of the Game", async () => {
    const word = uniqueWord();
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const game = `Hollow Knight ${word}`;
    const { winnie, challenges: [typo, other, none] } = await winnieWith(owner, [
      { game, spec: "Hitlss" },
      { game, spec: "All bosses" },
      { game },
    ]);
    expect((await nameWinCondition(admin, typo.winConditionId, "Hitless")).status).toBe(200);

    const later = await createChallenge(owner, winnie.id, { game, spec: "hitless" });
    expect(later.winConditionId).toBe(typo.winConditionId);

    // The same spelling in another Game is another Win Condition's: no conflict
    const { challenges: [elsewhere] } = await winnieWith(owner, [
      { game: `Silksong ${word}`, spec: "Hitless run" },
    ]);
    expect((await nameWinCondition(admin, elsewhere.winConditionId, "hitless")).status).toBe(200);

    const taken = await expectError(await nameWinCondition(admin, other.winConditionId, "HITLESS"), 409, "win-condition-name-taken");
    expect(taken.data).toMatchObject({ name: "Hitless" });

    await expectError(await nameWinCondition(admin, none.winConditionId, "Any%"), 409, "no-win-condition-name");
  });
});

describe("the rules for a name", () => {
  it("refuse an empty or too long name as a Challenge's text, an unknown record, and change no Challenge's text", async () => {
    const word = uniqueWord();
    const admin = await signInAsAdmin();
    const owner = await signInAsOwner();
    const { winnie, challenges: [typo] } = await winnieWith(owner, [
      { game: `elden rign ${word}`, spec: "hitlss " },
    ]);

    await expectValidationError(await nameGame(admin, typo.gameId, "   "), "name", "name-required");
    await expectValidationError(await nameGame(admin, typo.gameId, "x".repeat(81)), "name", "name-too-long");
    await expectValidationError(await nameWinCondition(admin, typo.winConditionId, ""), "name", "name-required");
    await expectValidationError(await nameWinCondition(admin, typo.winConditionId, "x".repeat(81)), "name", "name-too-long");
    await expectError(await nameGame(admin, crypto.randomUUID(), "Elden Ring"), 404, "game-not-found");
    await expectError(await nameWinCondition(admin, crypto.randomUUID(), "Hitless"), 404, "win-condition-not-found");

    expect((await nameGame(admin, typo.gameId, word.padEnd(80, "x"))).status).toBe(200);
    expect((await nameWinCondition(admin, typo.winConditionId, "Hitless")).status).toBe(200);
    const [stored] = await readChallenges(owner, winnie.id);
    expect(stored).toMatchObject({ game: typo.game, spec: typo.spec });
  });
});
