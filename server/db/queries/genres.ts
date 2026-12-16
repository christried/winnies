import type { GenreBody } from "../../../shared/schemas/genre";
import type { AdminGenres } from "../../../shared/utils/admin-catalog";
import type { AdminGenre, Genre } from "../../../shared/utils/genres";
import { and, asc, eq, inArray, isNotNull, ne, notExists, or, sql } from "drizzle-orm";
import { db } from "..";
import { genreListFingerprint, inGenreOrder } from "../../../shared/utils/genres";
import { challenge, game, gameGenre, genre } from "../schema";
import { notDevOwnersAlone } from "./catalog";

// An open transaction, as `catalog.ts` has it, and not imported from `completion.ts` for the same reason.
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

// The list of Genres (ADR 0014, #835) and a Game's Genres (spec #655, #711) in a query, for the admin panel, the
// Surprise and sorting into Genres, and an Admin's Genres of a Game, written against the list.

/** A Genre with the line Winnies sorts by, which only the server reads. */
export interface GenreWithDescription extends Genre {
  description: string;
}

/** The query's Game's Genre keys, in the list's order. */
export const genreKeys = sql<string[]>`array(
  select ${gameGenre.genre} from ${gameGenre}
  inner join ${genre} on ${genre.key} = ${gameGenre.genre}
  where ${gameGenre.gameId} = ${game.id}
  order by ${genre.position}
)`;

/**
 * Today's list of Genres, in its order.
 * @param reader the database, or the open transaction that reads it
 * @returns each Genre's key, names and the line Winnies sorts by
 */
export async function readGenres(reader: Pick<Tx, "select"> = db): Promise<GenreWithDescription[]> {
  const rows = await reader.select({
    key: genre.key,
    en: genre.nameEn,
    de: genre.nameDe,
    description: genre.description,
  })
    .from(genre)
    .orderBy(asc(genre.position));
  return rows.map(({ key, en, de, description }) => ({
    key,
    name: { en, de },
    description,
  }));
}

/**
 * Today's list of Genres' keys, in its order.
 * @returns what a Game's Genres and a request name each Genre by
 */
export async function readGenreKeys(): Promise<string[]> {
  const rows = await db.select({ key: genre.key }).from(genre).orderBy(asc(genre.position));
  return rows.map(row => row.key);
}

/**
 * Holds today's list as it is until the transaction ends, for a write of Games' Genres against it (#835): no Genre of it
 * is deleted, renamed or described meanwhile, as each of those locks the rows it changes, a delete all of them. Every row
 * is held, in key order as a delete locks them, so the two never deadlock; the Games' rows come after.
 * @param tx the open transaction of the write
 * @returns the list, in its order
 */
export async function holdGenreList(tx: Tx): Promise<GenreWithDescription[]> {
  await tx.select({ key: genre.key }).from(genre).orderBy(asc(genre.key)).for("share");
  return readGenres(tx);
}

/**
 * Sets a Game's Genres as an Admin's (spec #655, #711), in place of any it had, or hands the Game back to Winnies with
 * null: no Genres, nobody set them, and the next sorting (#712) takes it. Either way it is no longer marked "fits no
 * Genre". They are written against the list as it is (`holdGenreList`): a key it does not have, also one deleted while
 * the request ran, refuses them all. The Game's row is written next, which holds it against a sorting writing at the
 * same time. Nothing here checks who asks: the route that calls it is a `defineAdminEventHandler`.
 * @param gameId the Game whose Genres they are
 * @param genres one to three keys of the list, each once, or null
 * @returns the Game's Genres in the list's order and who set them now, `unlisted` when the list no longer has one of
 * them, or undefined when there is no such Game
 */
export async function setGameGenres(gameId: string, genres: readonly string[] | null): Promise<AdminGenres | "unlisted" | undefined> {
  return db.transaction(async (tx) => {
    const list = genres === null
      ? []
      : (await holdGenreList(tx)).map(one => one.key);
    if (genres !== null && !genres.every(key => list.includes(key)))
      return "unlisted";
    const ordered = genres && inGenreOrder(list, genres);

    const [updated] = await tx.update(game)
      .set({
        genresSetBy: ordered === null
          ? "none"
          : "admin",
        fitsNoGenreFingerprint: null,
      })
      .where(eq(game.id, gameId))
      .returning({ id: game.id, genresSetBy: game.genresSetBy });
    if (!updated)
      return undefined;

    await tx.delete(gameGenre).where(eq(gameGenre.gameId, gameId));
    if (ordered !== null)
      await tx.insert(gameGenre).values(ordered.map(genre => ({ gameId, genre })));
    return {
      id: updated.id,
      genres: ordered ?? [],
      genresSetBy: updated.genresSetBy,
    };
  });
}

/**
 * The fingerprint of today's list (`genreListFingerprint`): what a Game marked "fits no Genre" (#712) is compared with.
 * @returns eight hex digits
 */
export async function todaysGenreFingerprint(): Promise<string> {
  return genreListFingerprint(await readGenreKeys());
}

// The list as an Admin keeps it (ADR 0014, spec #808 stories 39 to 45, #836): the Genres tab reads it, and adds, renames,
// describes and deletes its Genres. Nothing here checks who asks: the routes that call it are `defineAdminEventHandler`s.

/** How many Games have the query's Genre, a Game only dev Owners' Challenges point to left out (#831). */
const gameCount = sql<number>`(${db.select({ count: sql`count(*)::int` })
  .from(gameGenre)
  .innerJoin(game, eq(game.id, gameGenre.gameId))
  .where(and(eq(gameGenre.genre, genre.key), notDevOwnersAlone(challenge.gameId, game.id)))})`;

/** A Genre's row as the Genres tab shows it. */
const adminGenreRow = {
  key: genre.key,
  en: genre.nameEn,
  de: genre.nameDe,
  description: genre.description,
  gameCount,
};

/**
 * A row of `adminGenreRow` as the API answers it.
 * @param row a row the query read
 * @param row.key its key
 * @param row.en its English name
 * @param row.de its German name
 * @param row.description the line Winnies sorts by
 * @param row.gameCount how many Games have it
 * @returns the Genre, its names in one object
 */
function adminGenre({ key, en, de, description, gameCount }: { key: string; en: string; de: string; description: string; gameCount: number }): AdminGenre {
  return {
    key,
    name: { en, de },
    description,
    gameCount,
  };
}

/**
 * The list as the Genres tab shows it, in its order.
 * @returns each Genre with its names, the line Winnies sorts by and how many Games have it
 */
export async function readAdminGenres(): Promise<AdminGenre[]> {
  const rows = await db.select(adminGenreRow).from(genre).orderBy(asc(genre.position));
  return rows.map(adminGenre);
}

/**
 * Whether another Genre of the list has one of these names, each in its own language, whatever the case.
 * @param tx the open transaction of the write
 * @param body the names
 * @param body.nameEn the English name, compared with the others' English names
 * @param body.nameDe the German name, compared with the others' German names
 * @param other the Genre whose names they are now, which does not count; none for a new one
 * @returns true when one is taken
 */
async function nameTaken(tx: Tx, { nameEn, nameDe }: Pick<GenreBody, "nameEn" | "nameDe">, other?: string): Promise<boolean> {
  const [taken] = await tx.select({ key: genre.key })
    .from(genre)
    .where(and(
      or(
        sql`lower(${genre.nameEn}) = lower(${nameEn})`,
        sql`lower(${genre.nameDe}) = lower(${nameDe})`,
      ),
      other === undefined
        ? undefined
        : ne(genre.key, other),
    ))
    .limit(1);
  return taken !== undefined;
}

/**
 * Asks every Game that fits no Genre again (spec #808 story 45): a change of the list, whatever it is, takes the mark off,
 * so the next sorting sends them with today's list. A list whose keys changed would do so by its fingerprint alone; a
 * rename or a new line keeps the keys, and asks them all the same.
 * @param tx the open transaction of the change
 */
async function askFitsNoGenreAgain(tx: Tx): Promise<void> {
  await tx.update(game).set({ fitsNoGenreFingerprint: null }).where(isNotNull(game.fitsNoGenreFingerprint));
}

/**
 * Adds a Genre at the end of the list, under the key its English name gives.
 * @param key its key (`genreKeyOf`)
 * @param body its names and the line Winnies sorts by, trimmed
 * @returns the Genre, or `taken` when a Genre of the list has the key or one of the names
 */
export async function addGenre(key: string, body: GenreBody): Promise<AdminGenre | "taken"> {
  return db.transaction(async (tx) => {
    if (await nameTaken(tx, body))
      return "taken";
    const [added] = await tx.insert(genre)
      .values({
        key,
        nameEn: body.nameEn,
        nameDe: body.nameDe,
        description: body.description,
      })
      .onConflictDoNothing({ target: genre.key })
      .returning({ key: genre.key });
    if (!added)
      return "taken";
    await askFitsNoGenreAgain(tx);
    return {
      key,
      name: { en: body.nameEn, de: body.nameDe },
      description: body.description,
      gameCount: 0,
    };
  });
}

/**
 * Renames a Genre and gives it its line, in place: its key, its place in the list and its Games stay.
 * @param key the key of the Genre to edit
 * @param body its names and the line Winnies sorts by from now on, trimmed
 * @returns the Genre now, `taken` when another Genre has one of the names, or `not-found` when the list has no such Genre
 */
export async function editGenre(key: string, body: GenreBody): Promise<AdminGenre | "taken" | "not-found"> {
  return db.transaction(async (tx) => {
    if (await nameTaken(tx, body, key))
      return "taken";
    const [edited] = await tx.update(genre)
      .set({ nameEn: body.nameEn, nameDe: body.nameDe, description: body.description })
      .where(eq(genre.key, key))
      .returning(adminGenreRow);
    if (!edited)
      return "not-found";
    await askFitsNoGenreAgain(tx);
    return adminGenre(edited);
  });
}

/**
 * Deletes a Genre (ADR 0014): every Game loses it, an Admin's choice included, and a Game left with none is handed back
 * to Winnies, who sorts it again (spec #808 story 44). The list keeps at least one Genre: Winnies sorts against it, and
 * a list of none has nothing to sort into. The list's rows are locked first, in key order, so two deletes never take its
 * last two at once and a write of Games' Genres waits (`holdGenreList`); then the Games' rows, in id order as sorting and
 * a merge lock them, so none of them deadlock.
 * @param key the key of the Genre to delete
 * @returns how many Games lost it, `not-found` when the list has no such Genre, or `last-genre` when it is the list's
 * only one
 */
export async function deleteGenre(key: string): Promise<{ key: string; gameCount: number } | "not-found" | "last-genre"> {
  return db.transaction(async (tx) => {
    const keys = (await tx.select({ key: genre.key })
      .from(genre)
      .orderBy(asc(genre.key))
      .for("no key update")).map(row => row.key);
    if (!keys.includes(key))
      return "not-found";
    if (keys.length === 1)
      return "last-genre";

    const holders = (await tx.select({ id: game.id })
      .from(game)
      .innerJoin(gameGenre, eq(gameGenre.gameId, game.id))
      .where(eq(gameGenre.genre, key))
      .orderBy(game.id)
      .for("no key update", { of: game })).map(row => row.id);

    // The Games' Genres of it go with it (`gameGenre`'s cascade)
    await tx.delete(genre).where(eq(genre.key, key));
    if (holders.length > 0) {
      await tx.update(game)
        .set({ genresSetBy: "none", fitsNoGenreFingerprint: null })
        .where(and(
          inArray(game.id, holders),
          notExists(tx.select({ gameId: gameGenre.gameId }).from(gameGenre).where(eq(gameGenre.gameId, game.id))),
        ));
    }
    await askFitsNoGenreAgain(tx);
    return { key, gameCount: holders.length };
  });
}
