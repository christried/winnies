import type { CountedGenre, Genre } from "../../shared/utils/genres";

// The Genres the migration that moved them into the database writes (ADR 0014, #835), as the code and the message files
// had them until then: each key, its English and German name and the line Winnies sorts by, in the list's order. The
// API tests check the server against them; the component tests take them as the list the server answers.

/** A Genre with the line Winnies sorts by, which only the server reads. */
export interface MigratedGenre extends Genre {
  description: string;
}

/** The 19 Genres, in the list's order. */
export const MIGRATED_GENRES: readonly MigratedGenre[] = [
  {
    key: "action",
    name: { en: "Action", de: "Action" },
    description: "Fast real-time games about reflexes and combat that fit no narrower Genre, such as character action games.",
  },
  {
    key: "adventure",
    name: { en: "Adventure", de: "Abenteuer" },
    description: "Games about exploring a world and its story, solving its problems along the way.",
  },
  {
    key: "platformer",
    name: { en: "Platformer", de: "Jump ’n’ Run" },
    description: "Games about running and jumping across platforms and obstacles.",
  },
  {
    key: "metroidvania",
    name: { en: "Metroidvania", de: "Metroidvania" },
    description: "Games with one large connected map that opens up as new abilities are found.",
  },
  {
    key: "shooter",
    name: { en: "Shooter", de: "Shooter" },
    description: "Games whose combat is mainly aiming and shooting, first-person or third-person.",
  },
  {
    key: "fighting",
    name: { en: "Fighting", de: "Kampfspiel" },
    description: "Games of one-on-one or small-group close combat between characters, such as versus fighters.",
  },
  {
    key: "racing",
    name: { en: "Racing", de: "Rennspiel" },
    description: "Games about racing vehicles or characters against others or the clock.",
  },
  {
    key: "sports",
    name: { en: "Sports", de: "Sport" },
    description: "Games of a real sport or one built like it, such as football, golf or skating.",
  },
  {
    key: "puzzle",
    name: { en: "Puzzle", de: "Puzzle" },
    description: "Games whose challenge is mainly solving puzzles.",
  },
  {
    key: "strategy",
    name: { en: "Strategy", de: "Strategie" },
    description: "Games about planning and managing units, armies or resources, in turns or in real time.",
  },
  {
    key: "rpg",
    name: { en: "RPG", de: "Rollenspiel" },
    description: "Role-playing games: a character or party that grows through levels, gear and choices.",
  },
  {
    key: "roguelike",
    name: { en: "Roguelike", de: "Roguelike" },
    description: "Games of runs on generated levels where a death starts the run over, roguelites included.",
  },
  {
    key: "soulslike",
    name: { en: "Soulslike", de: "Soulslike" },
    description: "Hard action games built like Dark Souls: deliberate combat, stamina, checkpoints and lost progress on death.",
  },
  {
    key: "horror",
    name: { en: "Horror", de: "Horror" },
    description: "Games that aim to frighten, by atmosphere, threat or shock.",
  },
  {
    key: "survival",
    name: { en: "Survival", de: "Survival" },
    description: "Games about staying alive by gathering, crafting and managing hunger, health or shelter.",
  },
  {
    key: "simulation",
    name: { en: "Simulation", de: "Simulation" },
    description: "Games that simulate a real activity, a life or a system to run, such as farming, flying or building a city.",
  },
  {
    key: "sandbox",
    name: { en: "Sandbox", de: "Sandbox" },
    description: "Open games about building and making one's own goals, with few set objectives.",
  },
  {
    key: "rhythm",
    name: { en: "Rhythm", de: "Rhythmus" },
    description: "Games played to music, with input timed to the beat.",
  },
  {
    key: "party",
    name: { en: "Party", de: "Party" },
    description: "Games for a group playing together, made of short and light rounds or minigames.",
  },
];

/**
 * The list as the admin panel names it: the keys and the names.
 * @returns the Genres without their lines
 */
export function migratedGenreList(): Genre[] {
  return MIGRATED_GENRES.map(({ key, name }) => ({ key, name }));
}

/**
 * The list as `GET /api/catalog/genres` answers it (#858), every migrated Genre with Games to draw from: the keys, the
 * names and a count, the list's first Genre the most.
 * @returns the Genres with their counts, in the list's order
 */
export function countedGenreList(): CountedGenre[] {
  return migratedGenreList().map((genre, index) => ({ ...genre, count: MIGRATED_GENRES.length - index }));
}

/**
 * One of the migrated Genres.
 * @param key its key
 * @returns the Genre, with its names and line
 */
export function migratedGenre(key: string): MigratedGenre {
  const found = MIGRATED_GENRES.find(genre => genre.key === key);
  if (!found)
    throw new Error(`No migrated Genre has the key "${key}"`);
  return found;
}
