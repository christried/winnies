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

/**
 * A Genre as the Surprise's picker offers it (spec #849, #858): its key and names, and how many distinct Games of the
 * Surprise's pool have it. `GET /api/catalog/genres` answers only Genres with at least one.
 */
export interface CountedGenre extends Genre {
  count: number;
}

/** The sizes of the picker's chips, largest first: a band each, by the toggle chip's sizes (`UiToggleChip`). */
export const GENRE_SIZES = ["lg", "md", "sm"] as const;

/** The size of a Genre's chip. */
export type GenreSize = typeof GENRE_SIZES[number];

/** One band of the picker: its size and its Genres, in order. */
export interface GenreBand<T extends CountedGenre = CountedGenre> {
  size: GenreSize;
  genres: T[];
}

/**
 * Puts Genres into three bands by their count's rank (spec #849 story 27 and 28, #858): the third with the most large,
 * the middle third normal, the rest small. A Genre takes the band of the first rank its count holds, so a tie at a border
 * takes the larger band; fewer than three Genres are all normal. Within a band the order is by count, most first, then by
 * name in the page's language. A band left empty is left out.
 * @param genres the Genres with their counts
 * @param language the page's language, which names and sorts them
 * @returns the bands, largest first
 */
export function genreBands<T extends CountedGenre>(genres: readonly T[], language: Language): GenreBand<T>[] {
  const collator = new Intl.Collator(language);
  const ordered = [...genres].sort((a, b) => b.count - a.count || collator.compare(a.name[language], b.name[language]));
  const sizeOf = (genre: T): GenreSize => {
    if (ordered.length < GENRE_SIZES.length)
      return "md";
    const rank = ordered.findIndex(one => one.count === genre.count);
    return GENRE_SIZES[Math.floor(rank * GENRE_SIZES.length / ordered.length)]!;
  };
  return GENRE_SIZES
    .map(size => ({
      size,
      genres: ordered.filter(genre => sizeOf(genre) === size),
    }))
    .filter(band => band.genres.length > 0);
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
