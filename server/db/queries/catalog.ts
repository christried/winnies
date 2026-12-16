import { and, count, countDistinct, desc, eq, exists, inArray, ne, notExists, notLike, or, sql } from "drizzle-orm";
import { db } from "..";
import { MAX_SUGGESTIONS } from "../../../shared/constants";
import { catalogKey } from "../../../shared/utils/catalog-key";
import { challenge, game, gameKey, user, winCondition, winConditionKey, winnie } from "../schema";

// An open transaction, as `completion.ts` has it. Not imported from there: the test suites type this module (the dev
// reset), and `completion.ts` reaches the server's auto-imports through the Players rules (#683).
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

// The Games and the Variants every Challenge points to (ADR 0011, ADR 0012, spec #213, spec #654). Every write
// that creates a Challenge or changes its game or Variant points it with `pointersFor`, and every write that adds,
// changes or removes a Challenge ends on `nameCatalog` for the records it touched, in its own transaction; one that
// removes them by a cascade runs in `deletingChallengesOf`. Nothing here touches the Quota: a record of the Catalog is no
// creation of anyone's.

// What JavaScript's `trim()` takes off: its white space and line terminators. A Game's or a Variant's name is its
// Challenges' text trimmed this way, as the client trims what it sends (the migrations' data steps trim the same).
export const TRIMMED = " \t\n\v\f\r\u00A0\u1680\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200A\u2028\u2029\u202F\u205F\u3000\uFEFF";

/**
 * The name the Catalog shows a Game by, everywhere it names one (#704): an Admin's fix, else its majority's (`name`).
 */
export const gameName = sql<string>`coalesce(${game.adminName}, ${game.name})`;

/** The name the Catalog shows a Variant by, as a Game's (`gameName`): an Admin's fix, else its majority's. */
export const winConditionName = sql<string>`coalesce(${winCondition.adminName}, ${winCondition.name})`;

// A dev Owner's email is under `.invalid`, the domain reserved never to exist (RFC 6761), so no provider gives one: the
// dev sign-in's own domain is not written here, since the production build must not carry it (dev-sign-in.test.ts).
const DEV_OWNER_EMAIL = "%.invalid";

/**
 * Whether the query's Challenge is real play (#831): its Owner is no dev Owner. Every read of the Catalog keeps only
 * these, so a dev Owner's Challenges are never suggested, listed, counted, checked or drawn; nothing of theirs is
 * deleted, and their own Workspace shows them as ever. The query has the Challenge as `challenge`.
 */
export const realPlay = exists(db.select({ id: winnie.id })
  .from(winnie)
  .innerJoin(user, eq(user.id, winnie.ownerId))
  .where(and(eq(winnie.id, challenge.winnieId), notLike(user.email, DEV_OWNER_EMAIL))));

/**
 * Whether a Game or a Variant is no dev Owners' alone (#831): a real Owner's Challenge points to it, or none does. One
 * only dev Owners' Challenges point to is out of the Catalog's reads that list records whatever their Challenges.
 * @param pointer the Challenge's reference to such a record
 * @param id the query's record
 * @returns the condition
 */
export function notDevOwnersAlone(pointer: typeof challenge.gameId | typeof challenge.winConditionId, id: typeof game.id | typeof winCondition.id) {
  const pointing = (only?: typeof realPlay) => db.select({ id: challenge.id }).from(challenge).where(and(eq(pointer, id), only));
  return or(exists(pointing(realPlay)), notExists(pointing()));
}

/** What a Challenge points to in the Catalog: its Game, and the Variant of that Game its Variant text has. */
export interface CatalogPointers {
  gameId: string;
  winConditionId: string;
}

/**
 * The Game and the Variant a Challenge's texts point to: the Game a key of which the game's text has, and that
 * Game's Variant a key of which the Variant's text has, the empty one for none. Either is made when no
 * record has the key yet, with the text, trimmed, as its name. Two writes that make the same key at once get the same
 * record: the second waits for the first and then finds it.
 * @param tx The open transaction of the write.
 * @param gameText The game as the Owner typed it.
 * @param winConditionText The Variant as the Owner typed it; empty is none.
 * @returns The Game's and the Variant's ids.
 */
export async function pointersFor(tx: Tx, gameText: string, winConditionText: string): Promise<CatalogPointers> {
  const gameId = await gameFor(tx, gameText);
  return { gameId, winConditionId: await winConditionFor(tx, gameId, winConditionText) };
}

/**
 * The Game a game's text points to: the one its key leads to, made when none has it yet.
 * @param tx The open transaction of the write.
 * @param text The game as the Owner typed it.
 * @returns The Game's id.
 */
async function gameFor(tx: Tx, text: string): Promise<string> {
  const key = catalogKey(text);
  const leading = () => tx.select({ id: gameKey.gameId }).from(gameKey).where(eq(gameKey.key, key));

  const [known] = await leading();
  if (known)
    return known.id;

  // The key's insert waits for another write that inserts it at the same time, and then finds it taken: the Game made
  // here goes again, and the other's is the one
  const name = text.trim();
  const [made] = await tx.insert(game)
    .values({ name })
    .returning({ id: game.id });
  const [keyed] = await tx.insert(gameKey)
    .values({ key, gameId: made!.id })
    .onConflictDoNothing()
    .returning({ id: gameKey.gameId });
  if (keyed)
    return keyed.id;

  await tx.delete(game).where(eq(game.id, made!.id));
  // Committed by the other write, and this read sees it: a key is never deleted but with its Game, which only a merge
  // takes away (#707), after this write is done with it, so there is nothing to fail with
  const [found] = await leading();
  return found!.id;
}

/**
 * The Variant of a Game a Variant's text points to: the one its key leads to within the Game, made when
 * none has it yet; as `gameFor`.
 * @param tx The open transaction of the write.
 * @param gameId The Game of the Challenge.
 * @param text The Variant as the Owner typed it; empty is none, whose key is the empty one.
 * @returns The Variant's id.
 */
async function winConditionFor(tx: Tx, gameId: string, text: string): Promise<string> {
  const key = catalogKey(text);
  const leading = () => tx.select({ id: winConditionKey.winConditionId })
    .from(winConditionKey)
    .where(and(eq(winConditionKey.gameId, gameId), eq(winConditionKey.key, key)));

  const [known] = await leading();
  if (known)
    return known.id;

  const name = text.trim();
  const [made] = await tx.insert(winCondition)
    .values({ gameId, name })
    .returning({ id: winCondition.id });
  const [keyed] = await tx.insert(winConditionKey)
    .values({ gameId, key, winConditionId: made!.id })
    .onConflictDoNothing()
    .returning({ id: winConditionKey.winConditionId });
  if (keyed)
    return keyed.id;

  await tx.delete(winCondition).where(eq(winCondition.id, made!.id));
  const [found] = await leading();
  return found!.id;
}

/**
 * Keeps the names of Games and Variants current after a write that added, changed or removed Challenges of
 * theirs: each takes the trimmed spelling most of its Challenges use, a tie going to the spelling of the oldest
 * Challenge among the tied ones. One with no Challenges keeps its last name.
 *
 * The records are locked first, the Games and then the Variants, each in one order, so writes to one record's
 * Challenges name it one after the other, each counting what the one before it wrote.
 * @param tx The open transaction of the write, after its Challenges are written.
 * @param touched What the Challenges the write touched point to, before and after; repeats and an empty list are fine.
 */
export async function nameCatalog(tx: Tx, touched: readonly CatalogPointers[]): Promise<void> {
  await nameByMajority(tx, game, challenge.gameId, challenge.game, touched.map(pointers => pointers.gameId));
  await nameByMajority(tx, winCondition, challenge.winConditionId, challenge.spec, touched.map(pointers => pointers.winConditionId));
}

/**
 * Names records of one kind after the spelling most of their Challenges use (`nameCatalog`).
 * @param tx The open transaction of the write.
 * @param records The table of the records: the Games or the Variants.
 * @param pointer The Challenge's reference to such a record.
 * @param text The Challenge's text that names it.
 * @param ids The records to name.
 */
async function nameByMajority(
  tx: Tx,
  records: typeof game | typeof winCondition,
  pointer: typeof challenge.gameId | typeof challenge.winConditionId,
  text: typeof challenge.game | typeof challenge.spec,
  ids: readonly string[],
): Promise<void> {
  const sorted = [
    ...new Set(ids),
  ].sort();
  if (sorted.length === 0)
    return;

  // Not against the inserts of Challenges, whose reference to a record takes a lock this one lets through
  await tx.select({ id: records.id }).from(records).where(inArray(records.id, sorted)).orderBy(records.id).for("no key update");

  // Grouped by position: the trim's characters are a parameter, and Postgres takes two parameters for two expressions
  const spellings = tx.select({
    recordId: sql<string>`${pointer}`.as("record_id"),
    spelling: sql<string>`btrim(${text}, ${TRIMMED})`.as("spelling"),
    challenges: sql<number>`count(*)`.as("challenges"),
    first: sql`min(${challenge.createdAt})`.as("first"),
  })
    .from(challenge)
    .where(inArray(pointer, sorted))
    .groupBy(sql`1`, sql`2`)
    .as("spellings");

  // Most Challenges first, then the oldest; Challenges a Copy made in one write share their moment, and the spelling
  // settles those
  const majority = tx.selectDistinctOn([spellings.recordId], { recordId: spellings.recordId, spelling: spellings.spelling })
    .from(spellings)
    .orderBy(spellings.recordId, sql`${spellings.challenges} desc`, spellings.first, sql`${spellings.spelling} collate "C"`)
    .as("majority");

  await tx.update(records)
    .set({ name: sql`${majority.spelling}` })
    .from(majority)
    .where(sql`${records.id} = ${majority.recordId} and ${records.name} is distinct from ${majority.spelling}`);
}

/**
 * Runs a write that deletes a Winnie, or all an Owner's Winnies, and with them their Challenges by the cascade, and then
 * names the Games and the Variants those Challenges pointed to again (`nameCatalog`). The Winnies are locked
 * first, so no Challenge joins them before the write deletes them.
 * @param tx The open transaction of the delete.
 * @param of The Winnie, or the Owner, whose Challenges go.
 * @param write The delete. It gets what the Challenges point to, each pair once, and pushes onto it what it points a new
 *   Challenge to.
 * @returns What the write returns.
 */
export async function deletingChallengesOf<T>(
  tx: Tx,
  of: { winnieId: string } | { ownerId: string },
  write: (touched: CatalogPointers[]) => Promise<T>,
): Promise<T> {
  const theirs = "winnieId" in of
    ? eq(winnie.id, of.winnieId)
    : eq(winnie.ownerId, of.ownerId);

  await tx.select({ id: winnie.id }).from(winnie).where(theirs).for("update");
  const touched = await tx.selectDistinct({ gameId: challenge.gameId, winConditionId: challenge.winConditionId })
    .from(challenge)
    .innerJoin(winnie, eq(challenge.winnieId, winnie.id))
    .where(theirs);

  const result = await write(touched);
  await nameCatalog(tx, touched);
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
 * Whether a key matches what an Owner has typed: a word of it starts with each typed word, in any order. The admin
 * panel's search of the Catalog matches the same way (#702).
 * @param key The key column.
 * @param words The words of the typed text's key.
 * @returns The condition; none for no words.
 */
export function matching(key: typeof gameKey.key | typeof winConditionKey.key, words: readonly string[]) {
  return and(...words.map(word => sql`(' ' || ${key}) like ${wordStart(word)}`));
}

/**
 * Game suggestions for what an Owner has typed (spec #213): the Games a key of which matches the typed text's key
 * (`matching`). The most played first: by the Owners with a Challenge on the Game, then by those Challenges, then by
 * name. A dev Owner's Challenges are left out (#831), and so is a Game no Challenge points to, and a Rejected one (#702):
 * Approved and Unreviewed alike are suggested, in the one order. Names only, an Admin's fix where there is one (#704), never who played them.
 * @param text What the Owner has typed in a game field so far.
 * @returns At most `MAX_SUGGESTIONS` names, the most played first.
 */
export async function suggestGames(text: string): Promise<string[]> {
  const words = catalogKey(text).split(" ").filter(Boolean);
  if (words.length === 0)
    return [];

  const rows = await db.select({ name: gameName })
    .from(game)
    .innerJoin(challenge, eq(challenge.gameId, game.id))
    .innerJoin(winnie, eq(challenge.winnieId, winnie.id))
    .where(and(
      realPlay,
      ne(game.review, "rejected"),
      exists(db.select({ key: gameKey.key }).from(gameKey).where(and(eq(gameKey.gameId, game.id), matching(gameKey.key, words)))),
    ))
    .groupBy(game.id)
    .orderBy(desc(countDistinct(winnie.ownerId)), desc(count()), sql`${gameName} collate "und-x-icu"`)
    .limit(MAX_SUGGESTIONS);

  return rows.map(row => row.name);
}

/**
 * Variant suggestions for a Challenge's game and what an Owner has typed in its Variant field (spec #213,
 * #701): the Variants of the Game the game text's key leads to, none for an unknown game, a key of which matches
 * the typed text's key as the Games' do (`matching`). The most played first: by the Owners with a Challenge on the
 * Variant, then by those Challenges, then by name, as the Games, a dev Owner's left out (#831). The empty Variant, and one no
 * Challenge points to, is never suggested, nor a Rejected one (#703), nor any of a Rejected Game (#702), whatever its own Review. Names
 * only, an Admin's fix where there is one (#704), never who played them.
 * @param gameText the game in the Challenge's game field
 * @param text what the Owner has typed in the Variant field; a text without a key's word filters nothing
 * @returns At most `MAX_SUGGESTIONS` names, the most played first.
 */
export async function suggestWinConditions(gameText: string, text: string): Promise<string[]> {
  const typedGame = catalogKey(gameText);
  if (!typedGame)
    return [];
  const words = catalogKey(text).split(" ").filter(Boolean);

  const rows = await db.select({ name: winConditionName })
    .from(winCondition)
    .innerJoin(gameKey, eq(gameKey.gameId, winCondition.gameId))
    .innerJoin(game, eq(game.id, winCondition.gameId))
    .innerJoin(challenge, eq(challenge.winConditionId, winCondition.id))
    .innerJoin(winnie, eq(challenge.winnieId, winnie.id))
    .where(and(
      eq(gameKey.key, typedGame),
      realPlay,
      ne(game.review, "rejected"),
      ne(winCondition.review, "rejected"),
      exists(db.select({ key: winConditionKey.key })
        .from(winConditionKey)
        .where(and(eq(winConditionKey.winConditionId, winCondition.id), ne(winConditionKey.key, ""), matching(winConditionKey.key, words)))),
    ))
    .groupBy(winCondition.id)
    .orderBy(desc(countDistinct(winnie.ownerId)), desc(count()), sql`${winConditionName} collate "und-x-icu"`)
    .limit(MAX_SUGGESTIONS);

  return rows.map(row => row.name);
}
