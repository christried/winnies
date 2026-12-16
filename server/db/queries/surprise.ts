import type { SQL } from "drizzle-orm";
import type { Genre } from "../../../shared/utils/genres";
import type { SurpriseCandidate, SurpriseDraw, SurpriseEntry, SurpriseReroll } from "../../../shared/utils/surprise";
import type { Tx } from "./quota";
import { and, eq, exists, inArray, isNotNull, sql } from "drizzle-orm";
import { db } from "..";
import { inGenreOrder } from "../../../shared/utils/genres";
import { drawSurprise, rerollSurprise, targetSeconds } from "../../../shared/utils/surprise";
import { challenge, game, gameGenre, winCondition, winConditionMerge, winnie } from "../schema";
import { gameName, notDevOwnersAlone, realPlay, winConditionName } from "./catalog";
import { genreKeys } from "./genres";
import { countingTimes, expectedTimeOf } from "./time-checks";

// The Surprise (GLOSSARY.md, spec #655, #713): its pool, read for a draw, a reroll and Create Winnie. The Expected times
// and the Owner counts are read here for the rule (`shared/utils/surprise.ts`) and never answered: an entry carries
// names and Genres alone (`entryOf`). Nothing here counts against a Quota but Create Winnie's own claim.

/** A Variant of the pool, as the rule reads it, with the names an entry answers. */
interface PoolRow extends SurpriseCandidate {
  game: string;
  winCondition: string;
}

/**
 * The pool's Variants (spec #655): Approved ones of Approved Games that have an Expected time. A Game or a Variant
 * merged away is no longer there, nor one only dev Owners' Challenges point to (#831), whose Owners count no Owner. Each with its Expected time, its distinct Owners, its Game's Genres and the
 * names the Catalog shows.
 * @param within the transaction to read in, or the database
 * @param where which of the pool
 * @returns the rows, by id for a draw that is the same for the same source of randomness
 */
async function readPool(within: Tx | typeof db, where?: SQL): Promise<PoolRow[]> {
  const counting = countingTimes();
  const { expectedSeconds } = expectedTimeOf(counting);
  const rows = await within.select({
    id: winCondition.id,
    gameId: winCondition.gameId,
    game: gameName,
    winCondition: winConditionName,
    genres: genreKeys,
    expectedSeconds,
    owners: sql<number>`(
      select count(distinct ${winnie.ownerId})::int from ${challenge}
      inner join ${winnie} on ${winnie.id} = ${challenge.winnieId}
      where ${challenge.winConditionId} = ${winCondition.id} and ${realPlay}
    )`,
  })
    .from(winCondition)
    .innerJoin(game, eq(game.id, winCondition.gameId))
    .leftJoin(counting, eq(counting.winConditionId, winCondition.id))
    .where(and(
      eq(game.review, "approved"),
      eq(winCondition.review, "approved"),
      isNotNull(expectedSeconds),
      notDevOwnersAlone(challenge.gameId, game.id),
      notDevOwnersAlone(challenge.winConditionId, winCondition.id),
      where,
    ))
    .orderBy(winCondition.id);
  return rows.map(row => ({
    ...row,
    genres: inGenreOrder(row.genres),
    expectedSeconds: row.expectedSeconds!,
  }));
}

/**
 * The pool, of the chosen Genres: those whose Game has one of them; all for none.
 * @param genres the chosen Genres
 * @returns the rows
 */
function poolOf(genres: readonly Genre[]): Promise<PoolRow[]> {
  return readPool(db, genres.length === 0
    ? undefined
    : exists(db.select({ gameId: gameGenre.gameId })
        .from(gameGenre)
        .where(and(eq(gameGenre.gameId, game.id), inArray(gameGenre.genre, [...genres])))));
}

/**
 * What the Owner gets of a Variant of the pool: never its time or its Owners.
 * @param row the pool's row
 * @returns its id, names and Genres
 */
function entryOf(row: PoolRow): SurpriseEntry {
  return {
    id: row.id,
    game: row.game,
    winCondition: row.winCondition,
    genres: [...row.genres],
  };
}

/**
 * Draws a Surprise for the hours and the chosen Genres (spec #655, Drawing a Surprise).
 * @param hours the hours, whole, `MIN_SURPRISE_HOURS` to `MAX_SURPRISE_HOURS`
 * @param genres the chosen Genres; none for a mix of all
 * @returns the drawn entries in order, and whether they fall short of the hours
 */
export async function drawFromPool(hours: number, genres: readonly Genre[]): Promise<SurpriseDraw> {
  const { picked, short } = drawSurprise({
    pool: await poolOf(genres),
    hours,
    genres,
    random: Math.random,
  });
  return {
    entries: picked.map(entryOf),
    short,
  };
}

/**
 * Rerolls one Challenge of a Surprise (spec #655, Rerolling one): from the pool of the draw's Genres, without the Games
 * of the listed Variants and of the replaced one, near the replaced one's Expected time. One merged away since is
 * the one it went into. A replaced one without an Expected time now (or gone) stands for its share of the hours: the
 * hours split over the list.
 * @param reroll the draw's hours and Genres, the list and the one to replace
 * @param reroll.hours the draw's hours
 * @param reroll.genres the draw's Genres
 * @param reroll.listed the list's Variants
 * @param reroll.replace the one to replace
 * @returns the new entry, or none when the pool has nothing left
 */
export async function rerollFromPool({ hours, genres, listed, replace }: {
  hours: number;
  genres: readonly Genre[];
  listed: readonly string[];
  replace: string;
}): Promise<SurpriseReroll> {
  const ids = [
    ...new Set([...listed, replace]),
  ];
  // A listed Variant merged away since (#707) stands for the one it went into, with that one's Game and Expected
  // time
  const merges = await db.select({ id: winConditionMerge.winConditionId, intoId: winConditionMerge.intoId })
    .from(winConditionMerge)
    .where(inArray(winConditionMerge.winConditionId, ids));
  const resolved = (id: string) => merges.find(merge => merge.id === id)?.intoId ?? id;
  const counting = countingTimes();
  const known = await db.select({
    id: winCondition.id,
    gameId: winCondition.gameId,
    expectedSeconds: expectedTimeOf(counting).expectedSeconds,
  })
    .from(winCondition)
    .leftJoin(counting, eq(counting.winConditionId, winCondition.id))
    .where(inArray(winCondition.id, ids.map(resolved)));

  const replaced = known.find(one => one.id === resolved(replace))?.expectedSeconds ?? targetSeconds(hours) / ids.length;
  const entry = rerollSurprise({
    pool: await poolOf(genres),
    listedGames: known.map(one => one.gameId),
    expectedSeconds: replaced,
    random: Math.random,
  });
  return { entry: entry && entryOf(entry) };
}

/**
 * The listed Variants still in the pool, in the list's order, with their Games' and their own names as the
 * Catalog shows them: what Create Winnie makes Challenges of (spec #655, Creating). Ids no longer in the pool are left
 * out.
 * @param tx the creation's transaction
 * @param winConditionIds the list, in order
 * @returns the ones still in the pool, in order
 */
export async function stillInPool(tx: Tx, winConditionIds: readonly string[]): Promise<Pick<PoolRow, "id" | "gameId" | "game" | "winCondition">[]> {
  const rows = await readPool(tx, inArray(winCondition.id, [...winConditionIds]));
  return winConditionIds.flatMap(id => rows.filter(row => row.id === id));
}
