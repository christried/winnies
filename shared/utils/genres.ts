import type { Language } from "../constants";

// Winnies' own list of Genres (GLOSSARY.md, spec #655, #711): the kinds of game an Approved Game is sorted into, one to
// three each. Since 2.0's review the list is rows of its own, which Admins keep (ADR 0014, #835): each Genre a key, its
// name in every language and the line Winnies sorts by (`server/db/schema/genre.ts`). A key never changes its meaning.

/** A Genre of the list as the app names it: its key, and its name in each language. */
export interface Genre {
  key: string;
  name: Record<Language, string>;
}

/**
 * A Genre as the admin panel's Genres tab shows it (ADR 0014, #836): its key and names, the line Winnies sorts by, and
 * how many Games have it.
 */
export interface AdminGenre extends Genre {
  description: string;
  gameCount: number;
}

/** How long a Genre's name may be, in each language, and the line Winnies sorts by (#836). */
export const MAX_GENRE_NAME_LENGTH = 40;
export const MAX_GENRE_DESCRIPTION_LENGTH = 300;

/** How many Genres a Game has once it has any. */
export const MIN_GENRES = 1;
export const MAX_GENRES = 3;

/**
 * Who set a Game's Genres: nobody yet (or an Admin handed it back), Winnies' sorting, or an Admin, whose choice no
 * sorting overwrites.
 */
export const GENRES_SET_BY = ["none", "winnies", "admin"] as const;

/** Who set a Game's Genres. */
export type GenresSetBy = typeof GENRES_SET_BY[number];

/**
 * Genre keys in the list's order, each once, without keys the list does not have.
 * @param list the list's keys, in its order
 * @param keys the Genre keys as stored or sent
 * @returns the keys among them that the list has, in its order
 */
export function inGenreOrder(list: readonly string[], keys: readonly string[]): string[] {
  return list.filter(key => keys.includes(key));
}

/**
 * The fingerprint of a list of Genres: the same for the same keys in any order, another once a key is added or taken
 * out. A Game marked "fits no Genre" keeps the fingerprint of the list it was judged against, and Winnies sorts it again
 * once today's differs (spec #655 story 7). FNV-1a over the sorted keys, as eight hex digits: no crypto, so the browser
 * and the server compute it alike.
 * @param keys every Genre of the list, by its key
 * @returns eight hex digits
 */
export function genreListFingerprint(keys: readonly string[]): string {
  const text = [...keys].sort().join("\n");
  let hash = 0x811C9DC5;
  for (const char of text) {
    hash ^= char.codePointAt(0)!;
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, "0");
}

/**
 * The key a new Genre gets (#836): its English name in lower-case words of letters and digits, joined by hyphens, the
 * accents dropped. It never changes once made, also when the Genre is renamed.
 * @param nameEn the Genre's English name
 * @returns the key; empty for a name without a letter or a digit
 */
export function genreKeyOf(nameEn: string): string {
  return nameEn.normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
    .join("-");
}
