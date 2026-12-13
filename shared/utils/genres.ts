// Winnies' own list of Genres (GLOSSARY.md, spec #655, #711): the kinds of game an Approved Game is sorted into, one to
// three each. It grows only by a code change: a key here, its name in both message files (`common.genres.<key>`) and its
// line for Claude below. A key never changes its meaning, and one taken out leaves Games that have it; so the list grows.

/** Every Genre's key, in the order the admin panel and the Surprise list them. */
export const GENRES = [
  "action",
  "adventure",
  "platformer",
  "metroidvania",
  "shooter",
  "fighting",
  "racing",
  "sports",
  "puzzle",
  "strategy",
  "rpg",
  "roguelike",
  "soulslike",
  "horror",
  "survival",
  "simulation",
  "sandbox",
  "rhythm",
  "party",
] as const;

/** A Genre of the list. */
export type Genre = typeof GENRES[number];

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
 * Each Genre in one line, for Claude when Winnies sorts Games into Genres (#712): English, since only Claude reads them.
 * What a person reads is the Genre's name in the message files.
 */
export const GENRE_DESCRIPTIONS: Record<Genre, string> = {
  action: "Fast real-time games about reflexes and combat that fit no narrower Genre, such as character action games.",
  adventure: "Games about exploring a world and its story, solving its problems along the way.",
  platformer: "Games about running and jumping across platforms and obstacles.",
  metroidvania: "Games with one large connected map that opens up as new abilities are found.",
  shooter: "Games whose combat is mainly aiming and shooting, first-person or third-person.",
  fighting: "Games of one-on-one or small-group close combat between characters, such as versus fighters.",
  racing: "Games about racing vehicles or characters against others or the clock.",
  sports: "Games of a real sport or one built like it, such as football, golf or skating.",
  puzzle: "Games whose challenge is mainly solving puzzles.",
  strategy: "Games about planning and managing units, armies or resources, in turns or in real time.",
  rpg: "Role-playing games: a character or party that grows through levels, gear and choices.",
  roguelike: "Games of runs on generated levels where a death starts the run over, roguelites included.",
  soulslike: "Hard action games built like Dark Souls: deliberate combat, stamina, checkpoints and lost progress on death.",
  horror: "Games that aim to frighten, by atmosphere, threat or shock.",
  survival: "Games about staying alive by gathering, crafting and managing hunger, health or shelter.",
  simulation: "Games that simulate a real activity, a life or a system to run, such as farming, flying or building a city.",
  sandbox: "Open games about building and making one's own goals, with few set objectives.",
  rhythm: "Games played to music, with input timed to the beat.",
  party: "Games for a group playing together, made of short and light rounds or minigames.",
};

/**
 * Whether a text is a Genre of the list.
 * @param value the key to check
 * @returns true for a key of the list
 */
export function isGenre(value: unknown): value is Genre {
  return (GENRES as readonly unknown[]).includes(value);
}

/**
 * Genres in the list's order, each once, without keys the list does not have (one a later list took out).
 * @param keys the Genre keys as stored or sent
 * @returns the Genres among them, in the list's order
 */
export function inGenreOrder(keys: readonly string[]): Genre[] {
  return GENRES.filter(genre => keys.includes(genre));
}

/**
 * The fingerprint of a list of Genres: the same for the same keys in any order, another once a key is added or taken
 * out. A Game marked "fits no Genre" keeps the fingerprint of the list it was judged against, and Winnies sorts it again
 * once today's differs (spec #655 story 7). FNV-1a over the sorted keys, as eight hex digits: no crypto, so the browser
 * and the server compute it alike.
 * @param keys the list's keys, today's list without one
 * @returns eight hex digits
 */
export function genreListFingerprint(keys: readonly string[] = GENRES): string {
  const text = [...keys].sort().join("\n");
  let hash = 0x811C9DC5;
  for (const char of text) {
    hash ^= char.codePointAt(0)!;
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, "0");
}
