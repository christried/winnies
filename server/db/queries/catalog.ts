import { and, count, countDistinct, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "..";
import { MAX_SUGGESTIONS } from "../../../shared/constants";
import { catalogKey } from "../../../shared/utils/catalog-key";
import { challenge, game, winnie } from "../schema";

// An open transaction, as `completion.ts` has it. Not imported from there: the test suites type this module (the dev
// reset), and `completion.ts` reaches the server's auto-imports through the Players rules (#683).
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

// The Games every Challenge points to (ADR 0011, spec #213). Every write that creates a Challenge or changes its game
// points it with `gameFor`, and every write that adds, changes or removes a Challenge ends on `nameGames` for the Games
// it touched, in its own transaction; one that removes them by a cascade runs in `deletingChallengesOf`. Nothing here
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

  // Another write has it, committed, and this read sees it: a Game is never deleted, so there is nothing to fail with
  const [found] = await tx.select({ id: game.id }).from(game).where(eq(game.key, key));
  return found!.id;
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
 * Runs a write that deletes a Winnie, or all an Owner's Winnies, and with them their Challenges by the cascade, and then
 * names the Games those Challenges pointed to again (`nameGames`). The Winnies are locked first, so no Challenge joins
 * them before the write deletes them.
 * @param tx The open transaction of the delete.
 * @param of The Winnie, or the Owner, whose Challenges go.
 * @param write The delete. It gets the Games' ids, each once, and pushes onto them any Game it points a new Challenge to.
 * @returns What the write returns.
 */
export async function deletingChallengesOf<T>(
  tx: Tx,
  of: { winnieId: string } | { ownerId: string },
  write: (games: string[]) => Promise<T>,
): Promise<T> {
  const theirs = "winnieId" in of
    ? eq(winnie.id, of.winnieId)
    : eq(winnie.ownerId, of.ownerId);

  await tx.select({ id: winnie.id }).from(winnie).where(theirs).for("update");
  const rows = await tx.selectDistinct({ gameId: challenge.gameId })
    .from(challenge)
    .innerJoin(winnie, eq(challenge.winnieId, winnie.id))
    .where(theirs);
  const games = rows.map(row => row.gameId);

  const result = await write(games);
  await nameGames(tx, games);
  return result;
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
    .orderBy(desc(countDistinct(winnie.ownerId)), desc(count()), sql`${game.name} collate "und-x-icu"`)
    .limit(MAX_SUGGESTIONS);

  return rows.map(row => row.name);
}

/** One spelling of a Win Condition in a Game, as one Owner's Challenges use it. */
interface Spelling {
  spelling: string;
  ownerId: string;
  challenges: number;
  first: Date;
}

/** One Win Condition of a Game: its spellings' Challenges grouped by their key. */
interface WinCondition {
  owners: Set<string>;
  challenges: number;
  spellings: Map<string, { challenges: number; first: Date }>;
}

// Alphabetically as a person reads it, the last tie-break of the suggestions: ICU's English, which is its root
// order, as the Games sort in SQL (`collate "und-x-icu"`) and not by the database's default, which may be byte order
const alphabetically = new Intl.Collator("en");

/**
 * The spelling most of a Win Condition's Challenges use, a tie going to the spelling of the oldest Challenge among the
 * tied ones; as a Game's name (`nameGames`).
 * @param spellings the Win Condition's spellings with their Challenges and the oldest one's moment
 * @returns the spelling to show
 */
function majority(spellings: WinCondition["spellings"]): string {
  const [best] = [...spellings].sort(([a, x], [b, y]) =>
    y.challenges - x.challenges
    || x.first.getTime() - y.first.getTime()
    || (a < b
      ? -1
      : 1));
  return best![0];
}

/**
 * Win Condition suggestions for a Challenge's game and what an Owner has typed in its Win Condition field (spec #213):
 * the Win Conditions of the Game with the game text's key, none for an unknown game. Grouped by the Win Condition's key
 * and filtered as the games are (every typed word starts a word of the key, in any order). The most played first: by
 * the Owners with such a Challenge in the Game, then by those Challenges, then alphabetically; each in its majority
 * spelling. An empty Win Condition is never suggested. Win Conditions only, never who played them.
 * @param gameText the game in the Challenge's game field
 * @param text what the Owner has typed in the Win Condition field; a text without a key's word filters nothing
 * @returns At most `MAX_SUGGESTIONS` Win Conditions, the most played first.
 */
export async function suggestWinConditions(gameText: string, text: string): Promise<string[]> {
  const gameKey = catalogKey(gameText);
  if (!gameKey)
    return [];
  const typed = catalogKey(text).split(" ").filter(Boolean);

  // The key is the shared code's, so the Challenges come grouped by their exact spelling and Owner, and by key here
  const spelling = sql<string>`btrim(${challenge.spec}, ${TRIMMED})`;
  const rows: Spelling[] = await db.select({
    spelling: spelling.as("spelling"),
    ownerId: winnie.ownerId,
    challenges: sql<number>`count(*)::int`.as("challenges"),
    first: sql<Date>`min(${challenge.createdAt})`.mapWith(challenge.createdAt).as("first"),
  })
    .from(challenge)
    .innerJoin(game, eq(challenge.gameId, game.id))
    .innerJoin(winnie, eq(challenge.winnieId, winnie.id))
    .where(and(eq(game.key, gameKey), sql`${spelling} <> ''`))
    .groupBy(sql`1`, winnie.ownerId);

  const conditions = new Map<string, WinCondition>();
  for (const row of rows) {
    const key = catalogKey(row.spelling);
    const words = ` ${key}`;
    if (!typed.every(word => words.includes(` ${word}`)))
      continue;
    const condition = conditions.get(key) ?? {
      owners: new Set(),
      challenges: 0,
      spellings: new Map(),
    };
    conditions.set(key, condition);
    condition.owners.add(row.ownerId);
    condition.challenges += row.challenges;
    const known = condition.spellings.get(row.spelling);
    condition.spellings.set(row.spelling, {
      challenges: (known?.challenges ?? 0) + row.challenges,
      first: known && known.first < row.first
        ? known.first
        : row.first,
    });
  }

  return [
    ...conditions.values(),
  ]
    .map(condition => ({
      ...condition,
      shown: majority(condition.spellings),
    }))
    .sort((a, b) => b.owners.size - a.owners.size || b.challenges - a.challenges || alphabetically.compare(a.shown, b.shown))
    .slice(0, MAX_SUGGESTIONS)
    .map(condition => condition.shown);
}
