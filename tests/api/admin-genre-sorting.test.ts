import type { GenreSortingResult, GenreSortingState } from "../../shared/utils/genre-sorting";
import type { ClaudeRequest, SortingAnswer } from "../support/claude-stand-in";
import type { SignedInOwner } from "../support/owner";
import { eq } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import { game } from "../../server/db/schema";
import { claudeRequests, withSortingAnswers } from "../support/claude-stand-in";
import { createTestDb } from "../support/db";
import { MIGRATED_GENRES } from "../support/genres";
import { signInAsAdmin, signInAsOwner } from "../support/owner";
import { api } from "./api";
import { giveReview, readAdminGame, setGenres, uniqueWord, winnieWith } from "./helpers";

// Sorting into Genres (spec #655 stories 1 to 7, 12 and 13, #712): an Admin presses Sort into Genres, and Winnies asks
// Claude (the test build's Claude stand-in) to sort the Approved Games it may sort. The Catalog is one for the whole run:
// every test plays Games of its own, named with a word of its own, and tells the stand-in how to answer by that word
// alone. A Game the stand-in was told nothing of it leaves out of its answer, which fails it: another file's Approved
// Games stay as they were, and count as failed and left. So of a press's counts, how many were sorted and fit no Genre
// are this test's alone; how many failed and are left, at least this test's. No other file presses (the admin guard
// leaves an Admin's press to this file), so the requests the stand-in got since a test began are this file's.

const { db, pool } = createTestDb();
afterAll(() => pool.end());

/**
 * Fresh Games of the test's own, each in a Challenge of a fresh Owner's, Approved by an Admin.
 * @param admin the Admin who approves them
 * @param names the Games' names, each made unique with the test's word
 * @param word the test's word, a fresh one by default
 * @returns the Games' ids, in the names' order, and the word
 */
async function approvedGames(admin: SignedInOwner, names: string[], word = uniqueWord()): Promise<{ ids: string[]; word: string }> {
  const { challenges } = await winnieWith(await signInAsOwner(), names.map(name => ({ game: `${name} ${word}` })));
  const ids = challenges.map(challenge => challenge.gameId);
  await Promise.all(ids.map(id => giveReview(admin, `games/${id}`, "approved")));
  return { ids, word };
}

/**
 * Presses Sort into Genres as an Admin and checks the status.
 * @param admin the Admin who presses it
 * @returns the counts it answered
 */
async function sortIntoGenres(admin: SignedInOwner): Promise<GenreSortingResult> {
  const response = await api("/api/admin/catalog/genre-sorting", { as: admin, method: "POST" });
  expect(response.status).toBe(200);
  return response.json();
}

/**
 * The requests the stand-in got after the first `since`.
 * @param since how many it had got before
 * @returns the requests since, oldest first
 */
async function requestsSince(since: number): Promise<ClaudeRequest[]> {
  return (await claudeRequests()).slice(since);
}

/**
 * The ids of the Games the stand-in was asked about after the first `since` requests.
 * @param since how many requests it had got before
 * @returns the ids, each once
 */
async function sentSince(since: number): Promise<string[]> {
  return [
    ...new Set((await requestsSince(since)).flatMap(request => request.games.map(asked => asked.id))),
  ];
}

/**
 * Presses Sort into Genres until these Games are all sorted, five times at most: another file's Approved Games made
 * meanwhile are newer, and a press takes the newest first.
 * @param admin the Admin who presses it
 * @param ids the Games
 * @param answers how the stand-in answers them
 * @returns each press's counts and the requests it made
 */
async function sortUntilSorted(admin: SignedInOwner, ids: string[], answers: Record<string, SortingAnswer>) {
  const presses: { result: GenreSortingResult; requests: ClaudeRequest[] }[] = [];
  for (let press = 0; press < 5; press++) {
    const before = (await claudeRequests()).length;
    const result = await withSortingAnswers(answers, () => sortIntoGenres(admin));
    presses.push({ result, requests: await requestsSince(before) });
    const games = await Promise.all(ids.map(id => readAdminGame(admin, id)));
    if (games.every(one => one.genresSetBy === "winnies"))
      break;
  }
  return presses;
}

describe("sorting into Genres", () => {
  it("sends only Approved Games without Genres, and writes Claude's answer: one to three keys as Genres set by Winnies, none as fits no Genre", async () => {
    const admin = await signInAsAdmin();
    const { ids: [celeste, hades, tetris], word } = await approvedGames(admin, ["Celeste", "Hades", "Tetris"]);
    const { challenges: [unreviewed] } = await winnieWith(await signInAsOwner(), [
      { game: `Minecraft ${word}` },
    ]);
    const before = (await claudeRequests()).length;

    const result = await withSortingAnswers({
      [`Celeste ${word}`]: {
        kind: "genres",
        genres: ["platformer"],
      },
      [`Hades ${word}`]: {
        kind: "genres",
        genres: ["roguelike", "action"],
      },
      [`Tetris ${word}`]: { kind: "genres", genres: [] },
      [`Minecraft ${word}`]: {
        kind: "genres",
        genres: ["sandbox"],
      },
    }, () => sortIntoGenres(admin));

    expect(await readAdminGame(admin, celeste!)).toMatchObject({
      genres: ["platformer"],
      genresSetBy: "winnies",
      fitsNoGenre: false,
    });
    expect(await readAdminGame(admin, hades!)).toMatchObject({
      genres: ["action", "roguelike"],
      genresSetBy: "winnies",
      fitsNoGenre: false,
    });
    expect(await readAdminGame(admin, tetris!)).toMatchObject({ genres: [], genresSetBy: "none", fitsNoGenre: true });
    expect(await readAdminGame(admin, unreviewed!.gameId)).toMatchObject({ genres: [], genresSetBy: "none", fitsNoGenre: false });
    expect(await sentSince(before)).toEqual(expect.arrayContaining([celeste, hades, tetris]));
    expect(await sentSince(before)).not.toContain(unreviewed!.gameId);
    expect(result).toMatchObject({ sorted: 2, fitNoGenre: 1 });
    expect(result.left).toBeGreaterThanOrEqual(0);
  });

  it("asks Claude's Haiku at low effort, with today's list of Genres and each Game's id and name, for structured outputs", async () => {
    const admin = await signInAsAdmin();
    const { ids: [celeste], word } = await approvedGames(admin, ["Celeste"]);
    const before = (await claudeRequests()).length;

    await withSortingAnswers({
      [word]: {
        kind: "genres",
        genres: ["platformer"],
      },
    }, () => sortIntoGenres(admin));

    const [request] = (await requestsSince(before)).filter(one => one.games.some(asked => asked.id === celeste));
    expect(request!.games).toContainEqual({ id: celeste, name: `Celeste ${word}` });
    expect(request!.body).toMatchObject({
      model: "claude-haiku-5-5",
      output_config: {
        effort: "low",
        format: { type: "json_schema" },
      },
    });
    // The list is the database's (ADR 0014, #835): each Genre with the line it is sorted by, in the list's order, and its
    // keys the only ones the answer may hold. Another file's Genres would come after the migrated ones.
    expect(String(request!.body.system)).toContain(MIGRATED_GENRES.map(genre => `- ${genre.key}: ${genre.description}`).join("\n"));
    const keys = JSON.stringify(MIGRATED_GENRES.map(genre => genre.key));
    expect(JSON.stringify(request!.body.output_config!.format!.schema)).toContain(keys.slice(0, -1));
  });

  it("never sends or changes a Game whose Genres an Admin set, nor one Winnies sorted, and sorts one handed back", async () => {
    const admin = await signInAsAdmin();
    const { ids: [byAdmin, byWinnies], word } = await approvedGames(admin, ["Portal", "Braid"]);
    expect((await setGenres(admin, byAdmin!, ["puzzle"])).status).toBe(200);
    const answers = {
      [word]: {
        kind: "genres",
        genres: ["action"],
      },
    } as const;
    await withSortingAnswers(answers, () => sortIntoGenres(admin));
    expect(await readAdminGame(admin, byWinnies!)).toMatchObject({
      genres: ["action"],
      genresSetBy: "winnies",
    });
    const before = (await claudeRequests()).length;

    const result = await withSortingAnswers(answers, () => sortIntoGenres(admin));

    expect(await sentSince(before)).not.toContain(byAdmin);
    expect(await sentSince(before)).not.toContain(byWinnies);
    expect(await readAdminGame(admin, byAdmin!)).toMatchObject({
      genres: ["puzzle"],
      genresSetBy: "admin",
    });
    expect(result).toMatchObject({ sorted: 0, fitNoGenre: 0 });

    expect((await setGenres(admin, byAdmin!, null)).status).toBe(200);
    await withSortingAnswers(answers, () => sortIntoGenres(admin));
    expect(await readAdminGame(admin, byAdmin!)).toMatchObject({
      genres: ["action"],
      genresSetBy: "winnies",
    });
  });

  it("sends a Game that fits no Genre again only once the list it was judged against is not today's", async () => {
    const admin = await signInAsAdmin();
    const { ids: [desertBus], word } = await approvedGames(admin, ["Desert Bus"]);
    await withSortingAnswers({
      [word]: { kind: "genres", genres: [] },
    }, () => sortIntoGenres(admin));
    expect(await readAdminGame(admin, desertBus!)).toMatchObject({ genres: [], fitsNoGenre: true });
    const before = (await claudeRequests()).length;

    await withSortingAnswers({
      [word]: {
        kind: "genres",
        genres: ["simulation"],
      },
    }, () => sortIntoGenres(admin));
    expect(await sentSince(before)).not.toContain(desertBus);
    expect(await readAdminGame(admin, desertBus!)).toMatchObject({ genres: [], fitsNoGenre: true });

    // The list of Genres changes: the Game judged against another list than today's
    await db.update(game).set({ fitsNoGenreFingerprint: "00000000" }).where(eq(game.id, desertBus!));
    expect(await readAdminGame(admin, desertBus!)).toMatchObject({ fitsNoGenre: false });
    const result = await withSortingAnswers({
      [word]: {
        kind: "genres",
        genres: ["simulation"],
      },
    }, () => sortIntoGenres(admin));

    expect(await sentSince(before)).toContain(desertBus);
    expect(await readAdminGame(admin, desertBus!)).toMatchObject({
      genres: ["simulation"],
      genresSetBy: "winnies",
      fitsNoGenre: false,
    });
    expect(result).toMatchObject({ sorted: 1, fitNoGenre: 0 });
  });

  it("keeps a Game marked against the list the code had before the Genres moved into the database (#835)", async () => {
    const admin = await signInAsAdmin();
    const { ids: [desertBus], word } = await approvedGames(admin, ["Desert Bus"]);
    // The fingerprint of the 19 keys of the code, as a Game marked before the move keeps it
    await db.update(game).set({ fitsNoGenreFingerprint: "5641b731" }).where(eq(game.id, desertBus!));
    expect(await readAdminGame(admin, desertBus!)).toMatchObject({ genres: [], fitsNoGenre: true });
    const before = (await claudeRequests()).length;

    await withSortingAnswers({
      [word]: {
        kind: "genres",
        genres: ["simulation"],
      },
    }, () => sortIntoGenres(admin));

    expect(await sentSince(before)).not.toContain(desertBus);
    expect(await readAdminGame(admin, desertBus!)).toMatchObject({ genres: [], genresSetBy: "none", fitsNoGenre: true });
  });

  it.each([
    [
      "fails",
      { kind: "error" },
    ],
    [
      "is refused",
      { kind: "refusal" },
    ],
  ] as const)("leaves the Games of a request that %s as they were, counts them failed, and sorts them on the next press", async (_, answer) => {
    const admin = await signInAsAdmin();
    const { ids, word } = await approvedGames(admin, ["Celeste", "Hades"]);

    const failed = await withSortingAnswers({ [word]: answer }, () => sortIntoGenres(admin));

    expect(await Promise.all(ids.map(id => readAdminGame(admin, id)))).toEqual(ids.map(() => expect.objectContaining({
      genres: [],
      genresSetBy: "none",
      fitsNoGenre: false,
    })));
    expect(failed).toMatchObject({ sorted: 0, fitNoGenre: 0 });
    expect(failed.failed).toBeGreaterThanOrEqual(2);
    expect(failed.left).toBeGreaterThanOrEqual(2);

    const sorted = await withSortingAnswers({
      [word]: {
        kind: "genres",
        genres: ["action"],
      },
    }, () => sortIntoGenres(admin));

    expect(await Promise.all(ids.map(id => readAdminGame(admin, id)))).toEqual(ids.map(() => expect.objectContaining({
      genres: ["action"],
      genresSetBy: "winnies",
    })));
    expect(sorted).toMatchObject({ sorted: 2 });
  });

  it("fails a Game alone whose answer has four keys, or comes for an id that was not sent", async () => {
    const admin = await signInAsAdmin();
    const { ids: [four, unknown, sorted], word } = await approvedGames(admin, ["Four", "Unknown", "Sorted"]);

    const result = await withSortingAnswers({
      [`Four ${word}`]: {
        kind: "genres",
        genres: ["action", "adventure", "puzzle", "rpg"],
      },
      [`Unknown ${word}`]: {
        kind: "unknown-id",
        genres: ["puzzle"],
      },
      [`Sorted ${word}`]: {
        kind: "genres",
        genres: ["puzzle"],
      },
    }, () => sortIntoGenres(admin));

    expect(await readAdminGame(admin, four!)).toMatchObject({ genres: [], genresSetBy: "none", fitsNoGenre: false });
    expect(await readAdminGame(admin, unknown!)).toMatchObject({ genres: [], genresSetBy: "none", fitsNoGenre: false });
    expect(await readAdminGame(admin, sorted!)).toMatchObject({
      genres: ["puzzle"],
      genresSetBy: "winnies",
    });
    expect(result).toMatchObject({ sorted: 1, fitNoGenre: 0 });
    expect(result.failed).toBeGreaterThanOrEqual(2);
  });

  it("says how many Games wait to be sorted, and that it can sort them", async () => {
    const admin = await signInAsAdmin();
    await approvedGames(admin, ["Celeste", "Hades"]);

    const response = await api("/api/admin/catalog/genre-sorting", { as: admin });

    expect(response.status).toBe(200);
    const state: GenreSortingState = await response.json();
    expect(state.available).toBe(true);
    expect(state.gamesToSort).toBeGreaterThanOrEqual(2);
  });

  it("sorts at most 100 a press, in requests of at most 25 Games and at most 4 at once, and the next presses sort the rest", { timeout: 60_000 }, async () => {
    const admin = await signInAsAdmin();
    const word = uniqueWord();
    // 105 Games, of three Owners: a Winnie holds 50 Challenges
    const parts = await Promise.all([0, 1, 2].map(part => approvedGames(admin, Array.from({ length: 35 }, (_, index) => `Game ${part * 35 + index}`), word)));
    const ids = parts.flatMap(part => part.ids);

    const presses = await sortUntilSorted(admin, ids, {
      [word]: {
        kind: "genres",
        genres: ["party"],
      },
    });

    expect(presses.length).toBeGreaterThanOrEqual(2);
    const requests = presses.flatMap(press => press.requests);
    expect(requests.filter(request => request.games.length > 25)).toEqual([]);
    expect(Math.max(...requests.map(request => request.atOnce))).toBeLessThanOrEqual(4);
    expect(presses.filter(press => new Set(press.requests.flatMap(request => request.games.map(asked => asked.id))).size > 100)).toEqual([]);
    expect(presses.filter(({ result }) => result.sorted + result.fitNoGenre + result.failed > 100)).toEqual([]);
    expect(presses[0]!.result.left).toBeGreaterThanOrEqual(105 - presses[0]!.result.sorted);
    expect(presses.reduce((sum, { result }) => sum + result.sorted, 0)).toBe(105);
  });
});
