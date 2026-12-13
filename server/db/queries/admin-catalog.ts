import type { SQL } from "drizzle-orm";
import type { Review } from "../../../shared/constants";
import type { AdminCatalogCounts, AdminExpectedTime, AdminGame, AdminGameDetail, AdminNameFix, AdminPart, AdminSpelling, AdminWinCondition, AdminWinConditionReview, GameFilter } from "../../../shared/utils/admin-catalog";
import { and, eq, exists, ne, sql } from "drizzle-orm";
import { db } from "..";
import { ADMIN_PART_SIZE } from "../../../shared/constants";
import { catalogKey } from "../../../shared/utils/catalog-key";
import { challenge, game, gameKey, winCondition, winConditionKey, winnie } from "../schema";
import { gameName, matching, TRIMMED, winConditionName } from "./catalog";
import { countingTimes, countOpenTimeChecks, expectedTimeOf, expectedTimePartsOf } from "./time-checks";

// What the admin panel reads and writes of the Catalog (spec #654). Nothing here checks who asks: every route that calls
// it is a `defineAdminEventHandler`.

// How much a Game is played, for its row and its place in the list: its distinct Owners and its Challenges. A Game no
// Challenge points to anymore is listed too, with none.
const ownerCount = sql<number>`count(distinct ${winnie.ownerId})::int`;
const challengeCount = sql<number>`count(${challenge.id})::int`;

// A Game's Unreviewed Win Conditions (#703), none while the Game is Rejected: it takes them out with it
const unreviewedWinConditionCount = sql<number>`(
  select count(*)::int from ${winCondition}
  where ${winCondition.gameId} = ${game.id} and ${winCondition.review} = 'unreviewed' and ${game.review} <> 'rejected'
)`;

/**
 * Games with how much they are played, those the condition keeps, in the Catalog's relevance order (spec #213): the
 * most distinct Owners first, then the most Challenges, then by name, and by id where all of that is the same.
 * @param where which Games
 * @param after a condition on the order's values, for a part after a row
 * @returns the query
 */
function playedGames(where: SQL | undefined, after?: SQL) {
  return db.select({
    id: game.id,
    name: gameName,
    review: game.review,
    ownerCount,
    challengeCount,
    unreviewedWinConditionCount,
  })
    .from(game)
    .leftJoin(challenge, eq(challenge.gameId, game.id))
    .leftJoin(winnie, eq(winnie.id, challenge.winnieId))
    .where(where)
    .groupBy(game.id)
    .having(after)
    .orderBy(sql`${ownerCount} desc`, sql`${challengeCount} desc`, sql`${gameName} collate "und-x-icu"`, game.id);
}

/**
 * A part of the admin panel's list of Games (#702): those with the Review asked for, or all, a key of which matches the
 * searched text as the suggestions match it, in relevance order, `ADMIN_PART_SIZE` at a time.
 * @param query what the list shows
 * @param query.review the Review of the Games listed, or `all`
 * @param query.text the search; a text without a key's word searches nothing
 * @param query.after the Game the part starts after, by its place in the order now, whatever its Review: the last row
 *   the Admin was shown. A Game gone since (merged away) starts the list again.
 * @returns the part, and whether more follow
 */
export async function findAdminGames({ review, text, after }: { review: GameFilter; text: string; after?: string }): Promise<AdminPart<AdminGame>> {
  const words = catalogKey(text).split(" ").filter(Boolean);
  const [anchor] = after
    ? await playedGames(eq(game.id, after))
    : [];

  const rows = await playedGames(
    and(
      review === "all"
        ? undefined
        : eq(game.review, review),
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
 * the most used first; and its Win Conditions, none included and those no Challenge points to anymore too, in the
 * Catalog's relevance order, as the Games, each with its counted times and Expected time (#705).
 * @param gameId the id of the Game to show
 * @returns the Game, or undefined when there is no such Game
 */
export async function findAdminGame(gameId: string): Promise<AdminGameDetail | undefined> {
  const [found] = await db.select({
    id: game.id,
    name: gameName,
    nameFixed: sql<boolean>`${game.adminName} is not null`,
    review: game.review,
  })
    .from(game)
    .where(eq(game.id, gameId));
  if (!found)
    return undefined;

  // Grouped by position: the trim's characters are a parameter, as in `nameCatalog`
  const used = db.select({
    spelling: sql<string>`btrim(${challenge.game}, ${TRIMMED})`.as("spelling"),
    challengeCount: sql<number>`count(*)::int`.as("challenge_count"),
  })
    .from(challenge)
    .where(eq(challenge.gameId, gameId))
    .groupBy(sql`1`)
    .as("used");
  const spellings: AdminSpelling[] = await db.select({ spelling: used.spelling, challengeCount: used.challengeCount })
    .from(used)
    .orderBy(sql`${used.challengeCount} desc`, sql`${used.spelling} collate "und-x-icu"`, sql`${used.spelling} collate "C"`);

  // Later tickets add a Win Condition's fields here, beside its Review. Its counted times and Expected time (#705) are
  // one row per Win Condition, joined and grouped with it.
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
  })
    .from(winCondition)
    .leftJoin(challenge, eq(challenge.winConditionId, winCondition.id))
    .leftJoin(winnie, eq(winnie.id, challenge.winnieId))
    .leftJoin(counting, eq(counting.winConditionId, winCondition.id))
    .where(eq(winCondition.gameId, gameId))
    .groupBy(winCondition.id, counting.countedTimeCount, counting.medianSeconds)
    .orderBy(sql`${ownerCount} desc`, sql`${challengeCount} desc`, sql`${winConditionName} collate "und-x-icu"`, winCondition.id);

  return { ...found, spellings, winConditions };
}

/**
 * What waits for an Admin in the Catalog, for the admin panel's nav (spec #654): the Unreviewed Games (#702), the
 * Unreviewed Win Conditions of Games that are not Rejected (#703), and the open Time checks (#705).
 * @returns each count by its name
 */
export async function countCatalogWaiting(): Promise<AdminCatalogCounts> {
  const [games] = await db.select({ count: sql<number>`count(*)::int` }).from(game).where(eq(game.review, "unreviewed"));
  const [winConditions] = await db.select({ count: sql<number>`count(*)::int` })
    .from(winCondition)
    .innerJoin(game, eq(game.id, winCondition.gameId))
    .where(and(eq(winCondition.review, "unreviewed"), ne(game.review, "rejected")));
  return {
    unreviewedGames: games!.count,
    unreviewedWinConditions: winConditions!.count,
    openTimeChecks: await countOpenTimeChecks(),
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
 * Gives a Win Condition an Admin's Review (#703), any of them, back to Unreviewed too. Approving it approves its Game,
 * also a Rejected one; any other Review leaves the Game as it is. Its Challenges stay as they are.
 * @param winConditionId the Win Condition to review
 * @param review its Review from now on
 * @returns the Win Condition's id and Review and its Game's, or undefined when there is no such Win Condition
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
 * What fixing a name comes to (#704): the record with its name now, the name of the other record its key already leads
 * to (`taken`), or none when there is no such record.
 */
export type NameFixResult = AdminNameFix | { taken: string } | undefined;

/**
 * Fixes a Game's name, or clears the fix (#704). A fixed name holds whatever spelling most Challenges use later, and its
 * key is added to the Game's, so the spelling typed later leads to the Game; a key that leads to another Game already
 * refuses the name, and nothing changes. Clearing shows the majority's name again; the added key stays, as every key
 * does (`pointersFor`). No Challenge changes.
 * @param gameId the Game whose name it is
 * @param name the Admin's name, trimmed, or null to clear it
 * @returns what came of it
 */
export async function fixGameName(gameId: string, name: string | null): Promise<NameFixResult> {
  return db.transaction(async (tx) => {
    const [found] = await tx.select({ id: game.id }).from(game).where(eq(game.id, gameId));
    if (!found)
      return undefined;

    if (name !== null) {
      // The insert waits for another write that inserts the key at the same time, and the read then sees whose it is
      const key = catalogKey(name);
      await tx.insert(gameKey).values({ key, gameId }).onConflictDoNothing();
      const [leading] = await tx.select({ gameId: gameKey.gameId, name: gameName })
        .from(gameKey)
        .innerJoin(game, eq(game.id, gameKey.gameId))
        .where(eq(gameKey.key, key));
      if (leading!.gameId !== gameId)
        return { taken: leading!.name };
    }

    const [fixed] = await tx.update(game)
      .set({ adminName: name })
      .where(eq(game.id, gameId))
      .returning({ id: game.id, name: gameName, nameFixed: sql<boolean>`${game.adminName} is not null` });
    return fixed;
  });
}

/**
 * Fixes a Win Condition's name within its Game, or clears the fix, as a Game's (`fixGameName`): its key is added to the
 * Win Condition's keys within the Game, and one that leads to another Win Condition of the Game refuses the name. "No
 * Win Condition" keeps no name: every Challenge without a Win Condition text is its.
 * @param winConditionId the Win Condition whose name it is
 * @param name the Admin's name, trimmed, or null to clear it
 * @returns what came of it, or `none` for a name given to "no Win Condition"
 */
export async function fixWinConditionName(winConditionId: string, name: string | null): Promise<NameFixResult | "none"> {
  return db.transaction(async (tx) => {
    const [found] = await tx.select({ id: winCondition.id, gameId: winCondition.gameId }).from(winCondition).where(eq(winCondition.id, winConditionId));
    if (!found)
      return undefined;

    if (name !== null) {
      const { gameId } = found;
      const keyOf = (key: string) => tx.select({ winConditionId: winConditionKey.winConditionId, name: winConditionName })
        .from(winConditionKey)
        .innerJoin(winCondition, eq(winCondition.id, winConditionKey.winConditionId))
        .where(and(eq(winConditionKey.gameId, gameId), eq(winConditionKey.key, key)));

      const [none] = await keyOf("");
      if (none?.winConditionId === winConditionId)
        return "none";

      const key = catalogKey(name);
      await tx.insert(winConditionKey).values({ gameId, key, winConditionId }).onConflictDoNothing();
      const [leading] = await keyOf(key);
      if (leading!.winConditionId !== winConditionId)
        return { taken: leading!.name };
    }

    const [fixed] = await tx.update(winCondition)
      .set({ adminName: name })
      .where(eq(winCondition.id, winConditionId))
      .returning({ id: winCondition.id, name: winConditionName, nameFixed: sql<boolean>`${winCondition.adminName} is not null` });
    return fixed;
  });
}

/**
 * Sets a Win Condition's Expected time, or removes the Admin's with null, which brings the median of its counted times
 * back (spec #654, #706). Whatever is counted later, an Admin's time stays the Expected time.
 * @param winConditionId the Win Condition whose Expected time it is
 * @param seconds the Admin's Expected time, whole minutes within `MIN_EXPECTED_SECONDS` and `MAX_EXPECTED_SECONDS`, or null
 * @returns the Win Condition's Admin's time, median and Expected time now, or undefined when there is no such Win Condition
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
