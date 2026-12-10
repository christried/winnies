import type { Tx } from "./completion";
import { and, count, countDistinct, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "..";
import { MAX_SUGGESTIONS } from "../../../shared/constants";
import { catalogKey } from "../../../shared/utils/catalog-key";
import { challenge, game, winnie } from "../schema";

// The Games every Challenge points to (ADR 0011, spec #213). Every write that creates a Challenge or changes its game
// points it with `gameFor`, and every write that adds, changes or removes a Challenge ends on `nameGames` for the Games
// it touched, in its own transaction; one that removes them by a cascade reads them first (`gamesOf`). Nothing here
// touches the Quota: a Game is no creation of anyone's.

// What JavaScript's `trim()` takes off: its white space and line terminators. A Game's name is its Challenges' game
// text trimmed this way, as the client trims what it sends (the 2.0 migration's data step trims the same).
const TRIMMED = " \t\n\v\f\r\u00A0\u1680\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200A\u2028\u2029\u202F\u205F\u3000\uFEFF";

/**
 * The Game a game's text points to: the one with its key, inserted when none has it yet. Two writes that insert the
 * same key at once get the same Game: the second waits for the first and then finds it.
 * @param tx The open transaction of the write.
 * @param text The game as the Owner typed it.
 * @returns The Game's id.
 */
export async function gameFor(tx: Tx, text: string): Promise<string> {
  const key = catalogKey(text);

  const [inserted] = await tx.insert(game)
    .values({
      key,
      name: text.trim(),
    })
    .onConflictDoNothing({ target: game.key })
    .returning({ id: game.id });
  if (inserted)
    return inserted.id;

  // Another write has it, committed: a Game is never deleted
  const [found] = await tx.select({ id: game.id }).from(game).where(eq(game.key, key));
  if (!found)
    throw new Error(`No Game has the key "${key}" that refused the insert`);
  return found.id;
}

/**
 * Keeps Games' names current after a write that added, changed or removed Challenges of theirs: each takes the trimmed
 * spelling most of its Challenges use, a tie going to the spelling of the oldest Challenge among the tied ones. A Game
 * with no Challenges keeps its last name.
 *
 * The Games are locked first, in one order, so writes to one Game's Challenges name it one after the other, each
 * counting what the one before it wrote.
 * @param tx The open transaction of the write, after its Challenges are written.
 * @param gameIds The Games the write touched; repeats and an empty list are fine.
 */
export async function nameGames(tx: Tx, gameIds: readonly string[]): Promise<void> {
  const ids = [
    ...new Set(gameIds),
  ].sort();
  if (ids.length === 0)
    return;

  // Not against the inserts of Challenges, whose reference to a Game takes a lock this one lets through
  await tx.select({ id: game.id }).from(game).where(inArray(game.id, ids)).orderBy(game.id).for("no key update");

  // Grouped by position: the trim's characters are a parameter, and Postgres takes two parameters for two expressions
  const spellings = tx.select({
    gameId: challenge.gameId,
    spelling: sql<string>`btrim(${challenge.game}, ${TRIMMED})`.as("spelling"),
    challenges: sql<number>`count(*)`.as("challenges"),
    first: sql`min(${challenge.createdAt})`.as("first"),
  })
    .from(challenge)
    .where(inArray(challenge.gameId, ids))
    .groupBy(sql`1`, sql`2`)
    .as("spellings");

  // Most Challenges first, then the oldest; Challenges a Copy made in one write share their moment, and the spelling
  // settles those
  const majority = tx.selectDistinctOn([spellings.gameId], { gameId: spellings.gameId, spelling: spellings.spelling })
    .from(spellings)
    .orderBy(spellings.gameId, sql`${spellings.challenges} desc`, spellings.first, sql`${spellings.spelling} collate "C"`)
    .as("majority");

  await tx.update(game)
    .set({ name: sql`${majority.spelling}` })
    .from(majority)
    .where(sql`${game.id} = ${majority.gameId} and ${game.name} is distinct from ${majority.spelling}`);
}

/**
 * The Games the Challenges of a Winnie, or of all an Owner's Winnies, point to: read by a write that deletes those
 * Winnies, whose Challenges go by the cascade, so it can name the Games again after the delete (`nameGames`). The
 * Winnies are locked first, so no Challenge joins them between this read and the delete.
 * @param tx The open transaction of the delete.
 * @param of The Winnie, or the Owner, whose Challenges go.
 * @returns The Games' ids, each once.
 */
export async function gamesOf(tx: Tx, of: { winnieId: string } | { ownerId: string }): Promise<string[]> {
  const theirs = "winnieId" in of
    ? eq(winnie.id, of.winnieId)
    : eq(winnie.ownerId, of.ownerId);

  await tx.select({ id: winnie.id }).from(winnie).where(theirs).for("update");
  const rows = await tx.selectDistinct({ gameId: challenge.gameId })
    .from(challenge)
    .innerJoin(winnie, eq(challenge.winnieId, winnie.id))
    .where(theirs);

  return rows.map(row => row.gameId);
}

/**
 * The `like` pattern of a word's start: its own `%`, `_` and `\` match themselves. A key keeps those only when it is
 * a text of symbols as itself.
 * @param word A word of a key.
 * @returns What `' ' || key` is matched against for a word of it starting with the given one.
 */
function wordStart(word: string): string {
  return `% ${word.replace(/[\\%_]/g, char => `\\${char}`)}%`;
}

/**
 * Game suggestions for what an Owner has typed (spec #213): the Games a word of whose key starts with each word of the
 * typed text's key, in any order. The most played first: by the Owners with a Challenge on the Game, then by those
 * Challenges, then by name. A Game no Challenge points to is left out. Names only, never who played them.
 * @param text What the Owner has typed in a game field so far.
 * @returns At most `MAX_SUGGESTIONS` names, the most played first.
 */
export async function suggestGames(text: string): Promise<string[]> {
  const words = catalogKey(text).split(" ").filter(Boolean);
  if (words.length === 0)
    return [];

  const rows = await db.select({ name: game.name })
    .from(game)
    .innerJoin(challenge, eq(challenge.gameId, game.id))
    .innerJoin(winnie, eq(challenge.winnieId, winnie.id))
    .where(and(...words.map(word => sql`(' ' || ${game.key}) like ${wordStart(word)}`)))
    .groupBy(game.id)
    .orderBy(desc(countDistinct(winnie.ownerId)), desc(count()), game.name)
    .limit(MAX_SUGGESTIONS);

  return rows.map(row => row.name);
}
