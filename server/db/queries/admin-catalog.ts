import type { SQL } from "drizzle-orm";
import type { Review } from "../../../shared/constants";
import type { AdminCatalogCounts, AdminGame, AdminPart, GameFilter } from "../../../shared/utils/admin-catalog";
import { and, eq, exists, sql } from "drizzle-orm";
import { db } from "..";
import { ADMIN_PART_SIZE } from "../../../shared/constants";
import { catalogKey } from "../../../shared/utils/catalog-key";
import { challenge, game, gameKey, winnie } from "../schema";
import { matching } from "./catalog";

// What the admin panel reads and writes of the Catalog (spec #654). Nothing here checks who asks: every route that calls
// it is a `defineAdminEventHandler`.

// How much a Game is played, for its row and its place in the list: its distinct Owners and its Challenges. A Game no
// Challenge points to anymore is listed too, with none.
const ownerCount = sql<number>`count(distinct ${winnie.ownerId})::int`;
const challengeCount = sql<number>`count(${challenge.id})::int`;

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
    name: game.name,
    review: game.review,
    ownerCount,
    challengeCount,
  })
    .from(game)
    .leftJoin(challenge, eq(challenge.gameId, game.id))
    .leftJoin(winnie, eq(winnie.id, challenge.winnieId))
    .where(where)
    .groupBy(game.id)
    .having(after)
    .orderBy(sql`${ownerCount} desc`, sql`${challengeCount} desc`, sql`${game.name} collate "und-x-icu"`, game.id);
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
      ? sql`(-${ownerCount}, -${challengeCount}, ${game.name} collate "und-x-icu", ${game.id}) > (${-anchor.ownerCount}::int, ${-anchor.challengeCount}::int, ${anchor.name}::text collate "und-x-icu", ${anchor.id}::uuid)`
      : undefined,
  ).limit(ADMIN_PART_SIZE + 1);

  return {
    rows: rows.slice(0, ADMIN_PART_SIZE),
    more: rows.length > ADMIN_PART_SIZE,
  };
}

/**
 * What waits for an Admin in the Catalog, for the admin panel's nav (spec #654): the Unreviewed Games (#702).
 * @returns each count by its name
 */
export async function countCatalogWaiting(): Promise<AdminCatalogCounts> {
  const [games] = await db.select({ count: sql<number>`count(*)::int` }).from(game).where(eq(game.review, "unreviewed"));
  return { unreviewedGames: games!.count };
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
