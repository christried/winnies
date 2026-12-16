import type { GenreSortingResult, GenreSortingState } from "../../shared/utils/genre-sorting";
import type { AdminGenre } from "../../shared/utils/genres";
import type { ClaudeRequest, SortingAnswer } from "../support/claude-stand-in";
import type { SignedInOwner } from "../support/owner";
import { setTimeout as sleep } from "node:timers/promises";
import { eq, notInArray } from "drizzle-orm";
import { afterAll, afterEach, describe, expect, it } from "vitest";
import { game, genre } from "../../server/db/schema";
import { claudeRequests, releaseHeldAnswers, withSortingAnswers } from "../support/claude-stand-in";
import { createTestDb } from "../support/db";
import { MIGRATED_GENRES } from "../support/genres";
import { signInAsAdmin, signInAsOwner } from "../support/owner";
import { api } from "./api";
import { expectError, expectValidationError, giveReview, readAdminGame, setGenres, uniqueWord, winnieWith } from "./helpers";

// Sorting into Genres (spec #655 stories 1 to 7, 12 and 13, #712): an Admin presses Sort into Genres, and Winnies asks
// Claude (the test build's Claude stand-in) to sort the Approved Games it may sort. The Catalog is one for the whole run:
// every test plays Games of its own, named with a word of its own, and tells the stand-in how to answer by that word
// alone. A Game the stand-in was told nothing of it leaves out of its answer, which fails it: another file's Approved
// Games stay as they were, and count as failed and left. So of a press's counts, how many were sorted and fit no Genre
// are this test's alone; how many failed and are left, at least this test's. No other file presses (the admin guard
// leaves an Admin's press to this file), so the requests the stand-in got since a test began are this file's.
//
// The list of Genres an Admin keeps (ADR 0014, #836) is changed in this file alone, too (the admin guard leaves an Admin's
// writes of the list here): a change makes Winnies ask every Game that fits no Genre again, and a Genre added changes
// the list another file's test would sort against. Each test that changes it takes its own Genres out again after.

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
 * Waits until the stand-in was asked about every one of these Games after the first `since` requests: a press sent them.
 * @param since how many requests it had got before
 * @param ids the Games
 */
async function untilAsked(since: number, ids: readonly string[]): Promise<void> {
  for (let tries = 0; tries < 100; tries++) {
    const sent = await sentSince(since);
    if (ids.every(id => sent.includes(id)))
      return;
    await sleep(100);
  }
  throw new Error("The press never asked Claude about the Games");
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

// The Genres tab (ADR 0014, spec #808 stories 39 to 45, #836): an Admin lists, adds, renames, describes and deletes the
// Genres. Every Genre a test adds is named with a word of its own.

/** What an Admin sends for a Genre: both names and the line Winnies sorts by. */
interface GenreSent { nameEn: string; nameDe: string; description: string }

/**
 * A Genre of the test's own to send, named with a fresh word.
 * @param name its English name before the word
 * @returns both names and a line
 */
function genreToSend(name = "Bullet Hell"): GenreSent {
  const word = uniqueWord();
  return {
    nameEn: `${name} ${word}`,
    nameDe: `${name} auf Deutsch ${word}`,
    description: `Games of the test's own ${word}, where the screen fills with bullets to dodge.`,
  };
}

/**
 * The list as the Genres tab reads it, and checks it is answered.
 * @param admin the Admin who reads it
 * @returns every Genre, in the list's order
 */
async function listAdminGenres(admin: SignedInOwner): Promise<AdminGenre[]> {
  const response = await api("/api/admin/catalog/genres", { as: admin });
  expect(response.status).toBe(200);
  return response.json();
}

/**
 * Asks to add a Genre as an Admin.
 * @param admin the Admin
 * @param body what to send, as is
 * @returns the answer
 */
function askAddGenre(admin: SignedInOwner, body: unknown): Promise<Response> {
  return api("/api/admin/catalog/genres", { as: admin, method: "POST", json: body });
}

/**
 * Adds a Genre as an Admin, and checks it is added.
 * @param admin the Admin
 * @param sent its names and line, a fresh Genre's by default
 * @returns the Genre as the answer has it
 */
async function addGenre(admin: SignedInOwner, sent: GenreSent = genreToSend()): Promise<AdminGenre> {
  const response = await askAddGenre(admin, sent);
  expect(response.status).toBe(200);
  return response.json();
}

/**
 * Asks to rename and describe a Genre as an Admin.
 * @param admin the Admin
 * @param key the Genre's key
 * @param body what to send, as is
 * @returns the answer
 */
function askEditGenre(admin: SignedInOwner, key: string, body: unknown): Promise<Response> {
  return api(`/api/admin/catalog/genres/${key}`, { as: admin, method: "PUT", json: body });
}

/**
 * Asks to delete a Genre as an Admin.
 * @param admin the Admin
 * @param key the Genre's key
 * @returns the answer
 */
function askDeleteGenre(admin: SignedInOwner, key: string): Promise<Response> {
  return api(`/api/admin/catalog/genres/${key}`, { as: admin, method: "DELETE" });
}

/**
 * Marks a fresh Approved Game as fitting no Genre: Winnies sorted it and found none.
 * @param admin the Admin who approves it and presses
 * @returns the Game's id and its word
 */
async function gameFittingNoGenre(admin: SignedInOwner): Promise<{ id: string; word: string }> {
  const { ids: [id], word } = await approvedGames(admin, ["Desert Bus"]);
  await withSortingAnswers({
    [word]: { kind: "genres", genres: [] },
  }, () => sortIntoGenres(admin));
  expect(await readAdminGame(admin, id!)).toMatchObject({ genres: [], fitsNoGenre: true });
  return { id: id!, word };
}

describe("the list of Genres an Admin keeps", () => {
  // The list as the migration wrote it again, for this file's sorting and the other files
  afterEach(async () => {
    await db.delete(genre).where(notInArray(genre.key, MIGRATED_GENRES.map(one => one.key)));
  });

  it("lists every Genre in its order, with both names, the line Winnies sorts by and how many Games have it", async () => {
    const admin = await signInAsAdmin();
    const added = await addGenre(admin);
    const { ids } = await approvedGames(admin, ["Ikaruga", "Touhou"]);
    for (const id of ids)
      expect((await setGenres(admin, id, [added.key])).status).toBe(200);

    const list = await listAdminGenres(admin);

    expect(list.slice(0, MIGRATED_GENRES.length).map(({ key, name, description }) => ({ key, name, description }))).toEqual(MIGRATED_GENRES);
    expect(list.at(-1)).toEqual({ ...added, gameCount: 2 });
  });

  it("adds a Genre with both names and its line, after the others, keyed by its English name, for sorting and an Admin's Genres", async () => {
    const admin = await signInAsAdmin();
    const sent = genreToSend("Visual Novel");

    const added = await addGenre(admin, { ...sent, nameEn: `  ${sent.nameEn} ` });

    expect(added).toEqual({
      key: `visual-novel-${sent.nameEn.split(" ").at(-1)}`,
      name: { en: sent.nameEn, de: sent.nameDe },
      description: sent.description,
      gameCount: 0,
    } satisfies AdminGenre);
    expect((await listAdminGenres(admin)).at(-1)).toEqual(added);
    const named = await (await api("/api/catalog/genres", { as: await signInAsOwner() })).json();
    expect(named.at(-1)).toEqual({ key: added.key, name: added.name });

    // An Admin gives it to a Game, and Winnies sorts by its line
    const { ids: [game], word } = await approvedGames(admin, ["Doki Doki"]);
    expect((await setGenres(admin, game!, [added.key])).status).toBe(200);
    const before = (await claudeRequests()).length;
    await withSortingAnswers({
      [word]: { kind: "genres", genres: [] },
    }, () => sortIntoGenres(admin));
    const [request] = await requestsSince(before);
    expect(String(request!.body.system)).toContain(`- ${added.key}: ${sent.description}`);
  });

  it("refuses a Genre without both names and a line, or longer than they may be, and a name another Genre has", async () => {
    const admin = await signInAsAdmin();
    const sent = genreToSend();

    await expectValidationError(await askAddGenre(admin, { ...sent, nameEn: "  " }), "nameEn", "name-required");
    await expectValidationError(await askAddGenre(admin, { ...sent, nameDe: "" }), "nameDe", "name-required");
    await expectValidationError(await askAddGenre(admin, {
      ...sent,
      nameDe: "x".repeat(41),
    }), "nameDe", "name-too-long");
    await expectValidationError(await askAddGenre(admin, { ...sent, description: " " }), "description", "description-required");
    await expectValidationError(await askAddGenre(admin, {
      ...sent,
      description: "x".repeat(301),
    }), "description", "description-too-long");
    // A name of no letter or digit leaves no key
    await expectValidationError(await askAddGenre(admin, { ...sent, nameEn: "?!" }), "nameEn", "invalid");

    await expectError(await askAddGenre(admin, { ...sent, nameEn: "platformer" }), 409, "genre-name-taken");
    await expectError(await askAddGenre(admin, { ...sent, nameDe: "Jump ’n’ Run" }), 409, "genre-name-taken");
    // Another spelling of a key the list has
    await expectError(await askAddGenre(admin, { ...sent, nameEn: "RPG!" }), 409, "genre-name-taken");
    expect((await listAdminGenres(admin)).map(one => one.key)).toEqual(MIGRATED_GENRES.map(one => one.key));
  });

  it("renames a Genre and changes its line, keeping its key, its place and its Games", async () => {
    const admin = await signInAsAdmin();
    const added = await addGenre(admin);
    const next = await addGenre(admin);
    const { ids: [game] } = await approvedGames(admin, ["Ikaruga"]);
    expect((await setGenres(admin, game!, [added.key])).status).toBe(200);
    const renamed = genreToSend("Shoot ’em up");

    const response = await askEditGenre(admin, added.key, { ...renamed, nameDe: ` ${renamed.nameDe}  ` });

    expect(response.status).toBe(200);
    const edited = {
      key: added.key,
      name: { en: renamed.nameEn, de: renamed.nameDe },
      description: renamed.description,
      gameCount: 1,
    } satisfies AdminGenre;
    expect(await response.json()).toEqual(edited);
    expect((await listAdminGenres(admin)).slice(-2)).toEqual([edited, next]);
    expect(await readAdminGame(admin, game!)).toMatchObject({
      genres: [added.key],
      genresSetBy: "admin",
    });

    // Its own names again are no other Genre's
    expect((await askEditGenre(admin, added.key, renamed)).status).toBe(200);
  });

  it("refuses an edit as it refuses a new Genre, and a Genre the list does not have", async () => {
    const admin = await signInAsAdmin();
    const added = await addGenre(admin);
    const sent = genreToSend();

    await expectValidationError(await askEditGenre(admin, added.key, { ...sent, nameEn: "" }), "nameEn", "name-required");
    await expectValidationError(await askEditGenre(admin, added.key, { ...sent, description: "" }), "description", "description-required");
    await expectError(await askEditGenre(admin, added.key, { ...sent, nameEn: "Puzzle" }), 409, "genre-name-taken");
    await expectError(await askEditGenre(admin, `none-${uniqueWord()}`, sent), 404, "genre-not-found");
    expect((await listAdminGenres(admin)).at(-1)).toEqual(added);
  });

  it("deletes a Genre: its Games lose it, and one left with none is handed back to Winnies, who sorts it again", async () => {
    const admin = await signInAsAdmin();
    const added = await addGenre(admin);
    const { ids: [alone, withOthers, byWinnies], word } = await approvedGames(admin, ["Ikaruga", "Cuphead", "Touhou"]);
    expect((await setGenres(admin, alone!, [added.key])).status).toBe(200);
    expect((await setGenres(admin, withOthers!, [added.key, "action"])).status).toBe(200);
    await withSortingAnswers({
      [`Touhou ${word}`]: {
        kind: "genres",
        genres: [added.key],
      },
    }, () => sortIntoGenres(admin));
    expect(await readAdminGame(admin, byWinnies!)).toMatchObject({
      genres: [added.key],
      genresSetBy: "winnies",
    });

    const response = await askDeleteGenre(admin, added.key);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ key: added.key, gameCount: 3 });
    expect((await listAdminGenres(admin)).map(one => one.key)).not.toContain(added.key);
    expect(await readAdminGame(admin, alone!)).toMatchObject({ genres: [], genresSetBy: "none", fitsNoGenre: false });
    expect(await readAdminGame(admin, withOthers!)).toMatchObject({
      genres: ["action"],
      genresSetBy: "admin",
    });
    expect(await readAdminGame(admin, byWinnies!)).toMatchObject({ genres: [], genresSetBy: "none", fitsNoGenre: false });
    await expectError(await setGenres(admin, alone!, [added.key]), 422, "invalid");

    const before = (await claudeRequests()).length;
    await withSortingAnswers({
      [word]: {
        kind: "genres",
        genres: ["shooter"],
      },
    }, () => sortIntoGenres(admin));
    expect(await sentSince(before)).toEqual(expect.arrayContaining([alone, byWinnies]));
    expect(await sentSince(before)).not.toContain(withOthers);
    expect(await readAdminGame(admin, alone!)).toMatchObject({
      genres: ["shooter"],
      genresSetBy: "winnies",
    });

    await expectError(await askDeleteGenre(admin, added.key), 404, "genre-not-found");
  });

  it("writes a press against the list as it is when Claude answers: a Genre deleted meanwhile is no Game's, and no Game is marked fitting none", async () => {
    const admin = await signInAsAdmin();
    const added = await addGenre(admin);
    const { ids: [withAnother, withItAlone, fitting], word } = await approvedGames(admin, ["Ikaruga", "Touhou", "Desert Bus"]);
    const before = (await claudeRequests()).length;

    const result = await withSortingAnswers({
      [`Ikaruga ${word}`]: {
        kind: "genres",
        genres: [added.key, "shooter"],
        held: true,
      },
      [`Touhou ${word}`]: {
        kind: "genres",
        genres: [added.key],
        held: true,
      },
      [`Desert Bus ${word}`]: {
        kind: "genres",
        genres: [],
        held: true,
      },
    }, async () => {
      const pressed = sortIntoGenres(admin);
      await untilAsked(before, [withAnother!, withItAlone!, fitting!]);
      expect((await askDeleteGenre(admin, added.key)).status).toBe(200);
      await releaseHeldAnswers();
      return pressed;
    });

    expect(await readAdminGame(admin, withAnother!)).toMatchObject({
      genres: ["shooter"],
      genresSetBy: "winnies",
    });
    // Left as they were, for the next press
    expect(await readAdminGame(admin, withItAlone!)).toMatchObject({ genres: [], genresSetBy: "none", fitsNoGenre: false });
    expect(await readAdminGame(admin, fitting!)).toMatchObject({ genres: [], genresSetBy: "none", fitsNoGenre: false });
    expect(result).toMatchObject({ sorted: 1, fitNoGenre: 0 });
    expect(result.failed).toBeGreaterThanOrEqual(2);
  });

  it("marks no Game fitting no Genre when a Genre is renamed while Claude answers: the list it was judged against is gone", async () => {
    const admin = await signInAsAdmin();
    const added = await addGenre(admin);
    const { ids: [fitting], word } = await approvedGames(admin, ["Desert Bus"]);
    const before = (await claudeRequests()).length;

    const result = await withSortingAnswers({
      [word]: {
        kind: "genres",
        genres: [],
        held: true,
      },
    }, async () => {
      const pressed = sortIntoGenres(admin);
      await untilAsked(before, [fitting!]);
      expect((await askEditGenre(admin, added.key, genreToSend("Shoot ’em up"))).status).toBe(200);
      await releaseHeldAnswers();
      return pressed;
    });

    expect(await readAdminGame(admin, fitting!)).toMatchObject({ genres: [], genresSetBy: "none", fitsNoGenre: false });
    expect(result.fitNoGenre).toBe(0);
  });

  it.each([
    {
      change: "adding",
      // Nothing to make first
      prepare: async () => "",
      make: async (admin: SignedInOwner) => {
        await addGenre(admin);
      },
    },
    {
      change: "renaming",
      prepare: async (admin: SignedInOwner) => (await addGenre(admin)).key,
      make: async (admin: SignedInOwner, key: string) => {
        expect((await askEditGenre(admin, key, genreToSend())).status).toBe(200);
      },
    },
    {
      change: "describing",
      prepare: async (admin: SignedInOwner) => (await addGenre(admin)).key,
      make: async (admin: SignedInOwner, key: string) => {
        const [added] = (await listAdminGenres(admin)).filter(one => one.key === key);
        expect((await askEditGenre(admin, key, {
          nameEn: added!.name.en,
          nameDe: added!.name.de,
          description: "Another line to sort by.",
        })).status).toBe(200);
      },
    },
    {
      change: "deleting",
      prepare: async (admin: SignedInOwner) => (await addGenre(admin)).key,
      make: async (admin: SignedInOwner, key: string) => {
        expect((await askDeleteGenre(admin, key)).status).toBe(200);
      },
    },
  ])("asks the Games that fit no Genre again after $change a Genre", async ({ prepare, make }) => {
    const admin = await signInAsAdmin();
    const key = await prepare(admin);
    const { id, word } = await gameFittingNoGenre(admin);

    await make(admin, key);

    expect(await readAdminGame(admin, id)).toMatchObject({ genres: [], genresSetBy: "none", fitsNoGenre: false });
    const before = (await claudeRequests()).length;
    await withSortingAnswers({
      [word]: {
        kind: "genres",
        genres: ["simulation"],
      },
    }, () => sortIntoGenres(admin));
    expect(await sentSince(before)).toContain(id);
    expect(await readAdminGame(admin, id)).toMatchObject({
      genres: ["simulation"],
      genresSetBy: "winnies",
    });
  });
});
