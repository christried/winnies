import type { Genre } from "../../../shared/utils/genres";
import { asc, sql } from "drizzle-orm";
import { db } from "..";
import { genreListFingerprint } from "../../../shared/utils/genres";
import { game, gameGenre, genre } from "../schema";

// The list of Genres (ADR 0014, #835) and a Game's Genres (spec #655, #711) in a query, for the admin panel, the
// Surprise and sorting into Genres.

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
 * @returns each Genre's key, names and the line Winnies sorts by
 */
export async function readGenres(): Promise<GenreWithDescription[]> {
  const rows = await db.select({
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
 * The fingerprint of today's list (`genreListFingerprint`): what a Game marked "fits no Genre" (#712) is compared with.
 * @returns eight hex digits
 */
export async function todaysGenreFingerprint(): Promise<string> {
  return genreListFingerprint(await readGenreKeys());
}
