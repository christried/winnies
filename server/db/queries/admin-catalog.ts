import type { SQL } from "drizzle-orm";
import type { Review } from "../../../shared/constants";
import type { AdminCatalogCounts, AdminCountable, AdminExpectedTime, AdminGame, AdminGameDetail, AdminGenres, AdminMerged, AdminNameFix, AdminPart, AdminSpelling, AdminWinCondition, AdminWinConditionReview, GameFilter } from "../../../shared/utils/admin-catalog";
import type { ApiErrorCode } from "../../../shared/utils/api-error";
import type { Tx } from "./completion";
import { and, eq, exists, inArray, ne, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "..";
import { ADMIN_PART_SIZE } from "../../../shared/constants";
import { catalogKey } from "../../../shared/utils/catalog-key";
import { challenge, countedTime, game, gameGenre, gameKey, timeCheck, winCondition, winConditionKey, winConditionMerge, winnie } from "../schema";
import { gameName, matching, nameCatalog, notDevOwnersAlone, realPlay, TRIMMED, winConditionName } from "./catalog";
import { genreKeys, todaysGenreFingerprint } from "./genres";
import { countingTimes, countOpenTimeChecks, expectedTimeOf, expectedTimePartsOf } from "./time-checks";

// What the admin panel reads and writes of the Catalog (spec #654). Nothing here checks who asks: every route that calls
// it is a `defineAdminEventHandler`. Its reads leave a dev Owner's Challenges out (`realPlay`, #831); its writes take
// every Challenge.

// How much a Game is played, for its row and its place in the list: its distinct Owners and its Challenges. A Game no
// Challenge points to anymore is left out of the list and of every count until one points to it again; a Variant
// no Challenge points to is left out of the counts, and its Game's page lists it all the same, with none.
const ownerCount = sql<number>`count(distinct ${winnie.ownerId})::int`;
const challengeCount = sql<number>`count(${challenge.id})::int`;

/** Whether a real Owner's Challenge points to the Variant of the query's row. */
const winConditionPlayed = exists(db.select({ id: challenge.id }).from(challenge).where(and(eq(challenge.winConditionId, winCondition.id), realPlay)));

// A Game's Unreviewed Variants that a Challenge points to (#703), also while the Game is Rejected: only the nav's
// count leaves those out
const unreviewedWinConditionCount = sql<number>`(
  select count(*)::int from ${winCondition}
  where ${winCondition.gameId} = ${game.id} and ${winCondition.review} = 'unreviewed' and ${winConditionPlayed}
)`;

/**
 * Whether Winnies found no Genre of today's list for the query's Game (#712). One marked against another list is not:
 * the next sorting takes it.
 * @param fingerprint today's list's (`todaysGenreFingerprint`)
 * @returns the condition, true or false
 */
function fitsNoGenre(fingerprint: string) {
  return sql<boolean>`coalesce(${game.fitsNoGenreFingerprint} = ${fingerprint}, false)`;
}

/**
 * The Games a filter of the list keeps.
 * @param filter a Review, all, or the Games that fit no Genre
 * @param fingerprint today's list of Genres' (`todaysGenreFingerprint`)
 * @returns the condition, none for all
 */
function gameFilter(filter: GameFilter, fingerprint: string): SQL | undefined {
  if (filter === "all")
    return undefined;
  if (filter === "fits-no-genre")
    return fitsNoGenre(fingerprint);
  return eq(game.review, filter);
}

/**
 * Games a Challenge points to, with how much they are played, those the condition keeps, in the Catalog's relevance order (spec #213): the
 * most distinct Owners first, then the most Challenges, then by name, and by id where all of that is the same.
 * @param fingerprint today's list of Genres' (`todaysGenreFingerprint`)
 * @param where which Games
 * @param after a condition on the order's values, for a part after a row
 * @returns the query
 */
function playedGames(fingerprint: string, where: SQL | undefined, after?: SQL) {
  return db.select({
    id: game.id,
    name: gameName,
    review: game.review,
    ownerCount,
    challengeCount,
    unreviewedWinConditionCount,
    genres: genreKeys,
    fitsNoGenre: fitsNoGenre(fingerprint),
  })
    .from(game)
    .innerJoin(challenge, eq(challenge.gameId, game.id))
    .leftJoin(winnie, eq(winnie.id, challenge.winnieId))
    .where(and(realPlay, where))
    .groupBy(game.id)
    .having(after)
    .orderBy(sql`${ownerCount} desc`, sql`${challengeCount} desc`, sql`${gameName} collate "und-x-icu"`, game.id);
}

/**
 * A part of the admin panel's list of Games (#702): those with the Review asked for, or all, or those that fit no Genre
 * (#712), a key of which matches the searched text as the suggestions match it, in relevance order, `ADMIN_PART_SIZE` at
 * a time.
 * @param query what the list shows
 * @param query.review the Review of the Games listed, or `all`, or `fits-no-genre` (#712)
 * @param query.text the search; a text without a key's word searches nothing
 * @param query.after the Game the part starts after, by its place in the order now, whatever its Review: the last row
 *   the Admin was shown. A Game gone since (merged away, or no Challenge points to it now) starts the list again.
 * @returns the part, and whether more follow
 */
export async function findAdminGames({ review, text, after }: { review: GameFilter; text: string; after?: string }): Promise<AdminPart<AdminGame>> {
  const words = catalogKey(text).split(" ").filter(Boolean);
  const fingerprint = await todaysGenreFingerprint();
  const [anchor] = after
    ? await playedGames(fingerprint, eq(game.id, after))
    : [];

  const rows = await playedGames(
    fingerprint,
    and(
      gameFilter(review, fingerprint),
      words.length === 0
        ? undefined
        : exists(db.select({ key: gameKey.key }).from(gameKey).where(and(eq(gameKey.gameId, game.id), matching(gameKey.key, words)))),
    ),
    anchor
    // The order as one row: the counts negated, so every part of it is ascending
      ? sql`(-${ownerCount}, -${challengeCount}, ${gameName} collate "und-x-icu", ${game.id}) > (${-anchor.ownerCount}::int, ${-anchor.challengeCount}::int, ${anchor.name}::text collate "und-x-icu", ${anchor.id}::uuid)`
      : undefined,
  ).limit(ADMIN_PART_SIZE + 1);

  return {
    rows: rows.slice(0, ADMIN_PART_SIZE),
    more: rows.length > ADMIN_PART_SIZE,
  };
}

/**
 * A Game as its page in the admin panel shows it (#703): its name and Review; the spellings its Challenges use, trimmed,
 * the most used first; and its Variants, none included and those no Challenge points to anymore too, in the
 * Catalog's relevance order, as the Games, each with its counted times and Expected time (#705). A Game or a Variant
 * only dev Owners' Challenges point to is none (#831).
 * @param gameId the id of the Game to show
 * @returns the Game, or undefined when there is no such Game
 */
export async function findAdminGame(gameId: string): Promise<AdminGameDetail | undefined> {
  const fingerprint = await todaysGenreFingerprint();
  const [found] = await db.select({
    id: game.id,
    name: gameName,
    nameFixed: sql<boolean>`${game.adminName} is not null`,
    review: game.review,
    genres: genreKeys,
    genresSetBy: game.genresSetBy,
    fitsNoGenre: fitsNoGenre(fingerprint),
  })
    .from(game)
    .where(and(eq(game.id, gameId), notDevOwnersAlone(challenge.gameId, game.id)));
  if (!found)
    return undefined;

  // Grouped by position: the trim's characters are a parameter, as in `nameCatalog`
  const used = db.select({
    spelling: sql<string>`btrim(${challenge.game}, ${TRIMMED})`.as("spelling"),
    challengeCount: sql<number>`count(*)::int`.as("challenge_count"),
  })
    .from(challenge)
    .where(and(eq(challenge.gameId, gameId), realPlay))
    .groupBy(sql`1`)
    .as("used");
  const spellings: AdminSpelling[] = await db.select({ spelling: used.spelling, challengeCount: used.challengeCount })
    .from(used)
    .orderBy(sql`${used.challengeCount} desc`, sql`${used.spelling} collate "und-x-icu"`, sql`${used.spelling} collate "C"`);

  // Later tickets add a Variant's fields here, beside its Review. Its counted times and Expected time (#705) are
  // one row per Variant, joined and grouped with it.
  const counting = countingTimes();
  const winConditions: AdminWinCondition[] = await db.select({
    id: winCondition.id,
    name: winConditionName,
    nameFixed: sql<boolean>`${winCondition.adminName} is not null`,
    review: winCondition.review,
    ownerCount,
    challengeCount,
    ...expectedTimeOf(counting),
    ...expectedTimePartsOf(counting),
    adminCountable: winCondition.adminCountable,
  })
    .from(winCondition)
    .leftJoin(challenge, and(eq(challenge.winConditionId, winCondition.id), realPlay))
    .leftJoin(winnie, eq(winnie.id, challenge.winnieId))
    .leftJoin(counting, eq(counting.winConditionId, winCondition.id))
    .where(and(eq(winCondition.gameId, gameId), notDevOwnersAlone(challenge.winConditionId, winCondition.id)))
    .groupBy(winCondition.id, counting.countedTimeCount, counting.medianSeconds, counting.anyCounter)
    .orderBy(sql`${ownerCount} desc`, sql`${challengeCount} desc`, sql`${winConditionName} collate "und-x-icu"`, winCondition.id);

  return {
    ...found,
    spellings,
    winConditions,
  };
}

/**
 * What waits for an Admin in the Catalog, for the admin panel's nav (spec #654): the Unreviewed Games (#702), the
 * Unreviewed Variants of Games that are not Rejected (#703), each only while a Challenge points to it, and the open
 * Time checks (#705). Of the whole Catalog, or of one Game alone, counted the same way.
 * @param gameId the Game whose share is counted; none counts the whole Catalog
 * @returns each count by its name
 */
export async function countCatalogWaiting(gameId?: string): Promise<AdminCatalogCounts> {
  const ofGame = gameId === undefined
    ? undefined
    : eq(game.id, gameId);
  const [games] = await db.select({ count: sql<number>`count(*)::int` })
    .from(game)
    .where(and(
      ofGame,
      eq(game.review, "unreviewed"),
      exists(db.select({ id: challenge.id }).from(challenge).where(and(eq(challenge.gameId, game.id), realPlay))),
    ));
  const [winConditions] = await db.select({ count: sql<number>`count(*)::int` })
    .from(winCondition)
    .innerJoin(game, eq(game.id, winCondition.gameId))
    .where(and(ofGame, eq(winCondition.review, "unreviewed"), ne(game.review, "rejected"), winConditionPlayed));
  return {
    unreviewedGames: games!.count,
    unreviewedWinConditions: winConditions!.count,
    openTimeChecks: await countOpenTimeChecks(gameId),
  };
}

/**
 * Gives a Game an Admin's Review (#702), any of them, back to Unreviewed too. Its Challenges stay as they are.
 * @param gameId the Game to review
 * @param review its Review from now on
 * @returns the Game's id and Review, or undefined when there is no such Game
 */
export async function setGameReview(gameId: string, review: Review): Promise<{ id: string; review: Review } | undefined> {
  const [updated] = await db.update(game)
    .set({ review })
    .where(eq(game.id, gameId))
    .returning({ id: game.id, review: game.review });
  return updated;
}

/**
 * Sets a Game's Genres as an Admin's (spec #655, #711), in place of any it had, or hands the Game back to Winnies with
 * null: no Genres, nobody set them, and the next sorting (#712) takes it. Either way it is no longer marked "fits no
 * Genre". The Game's row is written first, which holds it against a sorting writing at the same time.
 * @param gameId the Game whose Genres they are
 * @param genres one to three keys of the list, each once and in its order, or null
 * @returns the Game's Genres and who set them now, or undefined when there is no such Game
 */
export async function setGameGenres(gameId: string, genres: string[] | null): Promise<AdminGenres | undefined> {
  return db.transaction(async (tx) => {
    const [updated] = await tx.update(game)
      .set({
        genresSetBy: genres === null
          ? "none"
          : "admin",
        fitsNoGenreFingerprint: null,
      })
      .where(eq(game.id, gameId))
      .returning({ id: game.id, genresSetBy: game.genresSetBy });
    if (!updated)
      return undefined;

    await tx.delete(gameGenre).where(eq(gameGenre.gameId, gameId));
    if (genres !== null)
      await tx.insert(gameGenre).values(genres.map(genre => ({ gameId, genre })));
    return {
      id: updated.id,
      genres: genres ?? [],
      genresSetBy: updated.genresSetBy,
    };
  });
}

/**
 * Gives a Variant an Admin's Review (#703), any of them, back to Unreviewed too. Approving it approves its Game,
 * also a Rejected one; any other Review leaves the Game as it is. Its Challenges stay as they are.
 * @param winConditionId the Variant to review
 * @param review its Review from now on
 * @returns the Variant's id and Review and its Game's, or undefined when there is no such Variant
 */
export async function setWinConditionReview(winConditionId: string, review: Review): Promise<AdminWinConditionReview | undefined> {
  return db.transaction(async (tx) => {
    const [updated] = await tx.update(winCondition)
      .set({ review })
      .where(eq(winCondition.id, winConditionId))
      .returning({ id: winCondition.id, review: winCondition.review, gameId: winCondition.gameId });
    if (!updated)
      return undefined;

    const [reviewed] = review === "approved"
      ? await tx.update(game).set({ review }).where(eq(game.id, updated.gameId)).returning({ id: game.id, review: game.review })
      : await tx.select({ id: game.id, review: game.review }).from(game).where(eq(game.id, updated.gameId));
    return { id: updated.id, review: updated.review, game: reviewed! };
  });
}

/**
 * Why the admin panel's write on a Game or a Variant is refused (#704, #707): the API's code it is answered with,
 * and, for a name taken, the name of the record its key already leads to.
 */
export interface CatalogRefusal {
  refused: Extract<ApiErrorCode, "game-not-found" | "win-condition-not-found" | "game-name-taken" | "win-condition-name-taken" | "no-win-condition-name" | "merge-into-itself" | "merge-across-games" | "no-win-condition-merge">;
  values?: { name: string };
}

/**
 * Fixes a Game's name, or clears the fix (#704). A fixed name holds whatever spelling most Challenges use later, and its
 * key is added to the Game's, so the spelling typed later leads to the Game; a key that leads to another Game already
 * refuses the name, and nothing changes. Clearing shows the majority's name again; the added key stays, as every key
 * does (`pointersFor`). No Challenge changes.
 * @param gameId the Game whose name it is
 * @param name the Admin's name, trimmed, or null to clear it
 * @returns the Game with its name now, or why it is refused
 */
export async function fixGameName(gameId: string, name: string | null): Promise<AdminNameFix | CatalogRefusal> {
  return db.transaction(async (tx) => {
    const [found] = await tx.select({ id: game.id }).from(game).where(eq(game.id, gameId));
    if (!found)
      return { refused: "game-not-found" };

    if (name !== null) {
      // The insert waits for another write that inserts the key at the same time, and the read then sees whose it is
      const key = catalogKey(name);
      await tx.insert(gameKey).values({ key, gameId }).onConflictDoNothing();
      const [leading] = await tx.select({ gameId: gameKey.gameId, name: gameName })
        .from(gameKey)
        .innerJoin(game, eq(game.id, gameKey.gameId))
        .where(eq(gameKey.key, key));
      if (leading!.gameId !== gameId) {
        return {
          refused: "game-name-taken",
          values: { name: leading!.name },
        };
      }
    }

    const [fixed] = await tx.update(game)
      .set({ adminName: name })
      .where(eq(game.id, gameId))
      .returning({ id: game.id, name: gameName, nameFixed: sql<boolean>`${game.adminName} is not null` });
    return fixed!;
  });
}

/**
 * Fixes a Variant's name within its Game, or clears the fix, as a Game's (`fixGameName`): its key is added to the
 * Variant's keys within the Game, and one that leads to another Variant of the Game refuses the name. "No
 * Variant" keeps no name: every Challenge without a Variant text is its.
 * @param winConditionId the Variant whose name it is
 * @param name the Admin's name, trimmed, or null to clear it
 * @returns the Variant with its name now, or why it is refused
 */
export async function fixWinConditionName(winConditionId: string, name: string | null): Promise<AdminNameFix | CatalogRefusal> {
  return db.transaction(async (tx) => {
    const [found] = await tx.select({ id: winCondition.id, gameId: winCondition.gameId }).from(winCondition).where(eq(winCondition.id, winConditionId));
    if (!found)
      return { refused: "win-condition-not-found" };

    if (name !== null) {
      const { gameId } = found;
      const keyOf = (key: string) => tx.select({ winConditionId: winConditionKey.winConditionId, name: winConditionName })
        .from(winConditionKey)
        .innerJoin(winCondition, eq(winCondition.id, winConditionKey.winConditionId))
        .where(and(eq(winConditionKey.gameId, gameId), eq(winConditionKey.key, key)));

      const [none] = await keyOf("");
      if (none?.winConditionId === winConditionId)
        return { refused: "no-win-condition-name" };

      const key = catalogKey(name);
      await tx.insert(winConditionKey).values({ gameId, key, winConditionId }).onConflictDoNothing();
      const [leading] = await keyOf(key);
      if (leading!.winConditionId !== winConditionId) {
        return {
          refused: "win-condition-name-taken",
          values: { name: leading!.name },
        };
      }
    }

    const [fixed] = await tx.update(winCondition)
      .set({ adminName: name })
      .where(eq(winCondition.id, winConditionId))
      .returning({ id: winCondition.id, name: winConditionName, nameFixed: sql<boolean>`${winCondition.adminName} is not null` });
    return fixed!;
  });
}

/**
 * Sets a Variant's Expected time, or removes the Admin's with null, which brings the median of its counted times
 * back (spec #654, #706). Whatever is counted later, an Admin's time stays the Expected time.
 * @param winConditionId the Variant whose Expected time it is
 * @param seconds the Admin's Expected time, whole minutes within `MIN_EXPECTED_SECONDS` and `MAX_EXPECTED_SECONDS`, or null
 * @returns the Variant's Admin's time, median and Expected time now, or undefined when there is no such Variant
 */
export async function setExpectedTime(winConditionId: string, seconds: number | null): Promise<AdminExpectedTime | undefined> {
  return db.transaction(async (tx) => {
    const [updated] = await tx.update(winCondition)
      .set({ adminExpectedSeconds: seconds })
      .where(eq(winCondition.id, winConditionId))
      .returning({ id: winCondition.id });
    if (!updated)
      return undefined;

    const counting = countingTimes();
    const [times] = await tx.select({
      id: winCondition.id,
      ...expectedTimePartsOf(counting),
      expectedSeconds: expectedTimeOf(counting).expectedSeconds,
    })
      .from(winCondition)
      .leftJoin(counting, eq(counting.winConditionId, winCondition.id))
      .where(eq(winCondition.id, winConditionId));
    return times;
  });
}

/**
 * Sets whether a Variant is Countable, or clears the Admin's choice with null, which gives it back to the rule: Countable
 * when any of its counted times that count came from a Challenge with a Counter (ADR 0016, #838).
 * @param winConditionId the Variant
 * @param countable the Admin's choice, or null
 * @returns the Variant's choice and Countable now, or undefined when there is no such Variant
 */
export async function setCountable(winConditionId: string, countable: boolean | null): Promise<AdminCountable | undefined> {
  return db.transaction(async (tx) => {
    const [updated] = await tx.update(winCondition)
      .set({ adminCountable: countable })
      .where(eq(winCondition.id, winConditionId))
      .returning({ id: winCondition.id });
    if (!updated)
      return undefined;

    const counting = countingTimes();
    const [now] = await tx.select({
      id: winCondition.id,
      adminCountable: winCondition.adminCountable,
      countable: expectedTimeOf(counting).countable,
    })
      .from(winCondition)
      .leftJoin(counting, eq(counting.winConditionId, winCondition.id))
      .where(eq(winCondition.id, winConditionId));
    return now;
  });
}

// Merging (spec #654, #707): B, the Game or the Variant merged away, into A, the one kept. A keeps its name, Review
// and Admin's Expected time; B's keys, Challenges, Time checks and counted times move to A, so what is typed later as B
// leads to A and no Time check given in B waits again; then B is deleted. No Challenge's text changes, and there is no
// undo: a slip is repaired by hand in the database, from the admin log's line.
//
// The merge locks B's Challenges first and the records after, the Games before the Variants, each in one order, as
// an Owner's write takes a Challenge before it points it (`pointersFor`) and names records (`nameCatalog`): neither waits
// on the other while the other waits on it. A write that read B's key before the merge and points a Challenge to B after
// it fails on B's absence rather than pointing anywhere, and the Owner tries again.

/**
 * Keeps the name A shows now (#707): its Admin's, else its majority's becomes its Admin's, so that B's Challenges, more
 * than A's maybe, never rename it. "No Variant" keeps none (#704), and every Challenge it has reads empty.
 * @param tx the merge's transaction
 * @param records the Games or the Variants
 * @param shown the name the record shows (`gameName`, `winConditionName`)
 * @param id A's id
 */
async function keepName(tx: Tx, records: typeof game | typeof winCondition, shown: SQL<string>, id: string) {
  await tx.update(records)
    .set({ adminName: shown })
    .where(and(eq(records.id, id), ne(records.name, "")));
}

/**
 * Merges Variant B into Variant A of a Game, B maybe of another Game merged into A's (`mergeGames`): B's
 * Challenges, Time checks and counted times move to A, its keys lead to A within A's Game, and B goes, recorded as
 * merged into A (`winConditionMerge`). A key A's Game has already leads to A there, and B's own goes with B's Game. A
 * keeps its name.
 * @param tx the merge's transaction, holding both locked
 * @param fromId B's id
 * @param intoId A's id
 * @param gameId A's Game
 */
async function joinWinCondition(tx: Tx, fromId: string, intoId: string, gameId: string) {
  await tx.update(challenge).set({ winConditionId: intoId }).where(eq(challenge.winConditionId, fromId));
  await tx.update(timeCheck).set({ winConditionId: intoId }).where(eq(timeCheck.winConditionId, fromId));
  await tx.update(countedTime).set({ winConditionId: intoId }).where(eq(countedTime.winConditionId, fromId));

  const kept = alias(winConditionKey, "kept_key");
  await tx.delete(winConditionKey).where(and(
    eq(winConditionKey.winConditionId, fromId),
    exists(tx.select({ key: kept.key })
      .from(kept)
      .where(and(eq(kept.gameId, gameId), eq(kept.key, winConditionKey.key), ne(kept.gameId, winConditionKey.gameId)))),
  ));
  await tx.update(winConditionKey).set({ gameId, winConditionId: intoId }).where(eq(winConditionKey.winConditionId, fromId));

  // Where B went, for a list that still names it (a Surprise's reroll): B's own record and those that led to B now lead
  // to A, before B goes
  await tx.update(winConditionMerge).set({ intoId }).where(eq(winConditionMerge.intoId, fromId));
  await tx.insert(winConditionMerge).values({ winConditionId: fromId, intoId });

  await tx.delete(winCondition).where(eq(winCondition.id, fromId));
  await keepName(tx, winCondition, winConditionName, intoId);
}

/**
 * Merges Game B into Game A (#707). B's Variants that read as one of A's, by a key both have, are merged into
 * that one, A's kept (`joinWinCondition`); the others become A's as they are, with their names, Reviews and Expected
 * times. Then every Challenge of B is A's, B's keys lead to A, and B is gone from every list and suggestion.
 * @param gameId B, the Game merged away
 * @param intoId A, the Game kept
 * @returns A's id and the name it keeps, or why the merge is refused: either Game not there, or a Game into itself
 */
export async function mergeGames(gameId: string, intoId: string): Promise<AdminMerged | CatalogRefusal> {
  return db.transaction(async (tx) => {
    await tx.select({ id: challenge.id }).from(challenge).where(eq(challenge.gameId, gameId)).orderBy(challenge.id).for("no key update");
    const found = await tx.select({ id: game.id }).from(game).where(inArray(game.id, [gameId, intoId])).orderBy(game.id).for("update");
    if (!found.some(one => one.id === gameId) || !found.some(one => one.id === intoId))
      return { refused: "game-not-found" };
    if (gameId === intoId)
      return { refused: "merge-into-itself" };
    await tx.select({ id: winCondition.id }).from(winCondition).where(inArray(winCondition.gameId, [gameId, intoId])).orderBy(winCondition.id).for("update");

    // A Variant of B with keys of two of A's (each fixed to the other's spelling) joins the one of its first key
    const theirs = alias(winConditionKey, "merged_key");
    const joins = await tx.selectDistinctOn([theirs.winConditionId], { fromId: theirs.winConditionId, intoId: winConditionKey.winConditionId })
      .from(theirs)
      .innerJoin(winConditionKey, and(eq(winConditionKey.gameId, intoId), eq(winConditionKey.key, theirs.key)))
      .where(eq(theirs.gameId, gameId))
      .orderBy(theirs.winConditionId, sql`${theirs.key} collate "C"`);
    for (const join of joins)
      await joinWinCondition(tx, join.fromId, join.intoId, intoId);

    await tx.update(challenge).set({ gameId: intoId }).where(eq(challenge.gameId, gameId));
    await tx.update(winCondition).set({ gameId: intoId }).where(eq(winCondition.gameId, gameId));
    await tx.update(winConditionKey).set({ gameId: intoId }).where(eq(winConditionKey.gameId, gameId));
    await tx.update(gameKey).set({ gameId: intoId }).where(eq(gameKey.gameId, gameId));
    await tx.delete(game).where(eq(game.id, gameId));
    await keepName(tx, game, gameName, intoId);

    // The majority's names count B's Challenges from now on, behind the names A keeps
    await nameCatalog(tx, await tx.selectDistinct({ gameId: challenge.gameId, winConditionId: challenge.winConditionId })
      .from(challenge)
      .where(eq(challenge.gameId, intoId)));
    const [kept] = await tx.select({ id: game.id, name: gameName }).from(game).where(eq(game.id, intoId));
    return kept!;
  });
}

/**
 * Merges Variant B into Variant A of the same Game (#707), as `joinWinCondition` does. "No Variant"
 * neither merges nor takes another: every Challenge without a Variant text is its, and none with one.
 * @param winConditionId B, the Variant merged away
 * @param intoId A, the Variant kept
 * @returns A's id and the name it keeps, or why the merge is refused: either Variant not there, into itself, into
 *   another Game's, or with "no Variant"
 */
export async function mergeWinConditions(winConditionId: string, intoId: string): Promise<AdminMerged | CatalogRefusal> {
  return db.transaction(async (tx) => {
    await tx.select({ id: challenge.id }).from(challenge).where(eq(challenge.winConditionId, winConditionId)).orderBy(challenge.id).for("no key update");
    const records = () => tx.select({
      id: winCondition.id,
      gameId: winCondition.gameId,
      none: sql<boolean>`${exists(tx.select({ key: winConditionKey.key })
        .from(winConditionKey)
        .where(and(eq(winConditionKey.winConditionId, winCondition.id), eq(winConditionKey.key, ""))))}`,
    })
      .from(winCondition)
      .where(inArray(winCondition.id, [winConditionId, intoId]))
      .orderBy(winCondition.id);
    // Their Game before them, as `nameCatalog` locks them
    const gameIds = (await records()).map(one => one.gameId);
    if (gameIds.length > 0)
      await tx.select({ id: game.id }).from(game).where(inArray(game.id, gameIds)).orderBy(game.id).for("no key update");
    const found = await records().for("update");
    const from = found.find(one => one.id === winConditionId);
    const into = found.find(one => one.id === intoId);
    if (!from || !into)
      return { refused: "win-condition-not-found" };
    if (from.id === into.id)
      return { refused: "merge-into-itself" };
    if (from.gameId !== into.gameId)
      return { refused: "merge-across-games" };
    if (from.none || into.none)
      return { refused: "no-win-condition-merge" };

    await joinWinCondition(tx, from.id, into.id, into.gameId);
    await nameCatalog(tx, [
      { gameId: into.gameId, winConditionId: into.id },
    ]);
    const [kept] = await tx.select({ id: winCondition.id, name: winConditionName }).from(winCondition).where(eq(winCondition.id, into.id));
    return kept!;
  });
}
