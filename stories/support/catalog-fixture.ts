// The Catalog as the stories answer it (spec #213, boards 24a–d): a fixed list of Games, most played first, and the Win
// Conditions of two of them, matched by the server's rule (every typed word starts a word of the key), at most 8. A
// game is known by its key, as the server knows it. A story that needs a slow or a failed answer gives its own.

import type { Catalog } from "../../app/composables/use-catalog";
import { MAX_SUGGESTIONS } from "../../shared/constants";
import { catalogKey } from "../../shared/utils/catalog-key";

/** The Games of the boards, the most played first. */
export const CATALOG_GAMES = [
  "Counter-Strike 2",
  "Dark Souls III",
  "Dark Souls",
  "Counter-Strike",
  "Dark Souls II",
  "Celeste",
  "Darkest Dungeon",
  "Dark Souls Remastered",
  "The Dark Pictures Anthology: Man of Medan",
  "Darksiders",
  "Count Lucanor",
  "Darkwood",
  "Elden Ring",
  "Pokémon Red",
] as const;

/** The Win Conditions of the boards' Games (24b, 24c), the most played first. */
export const CATALOG_WIN_CONDITIONS: Readonly<Record<string, readonly string[]>> = {
  "Celeste": [
    "Any%",
    "100%",
    "Farewell, golden strawberry",
    "All B-Sides",
    "All C-Sides",
    "All Red Berries",
    "Golden Strawberry, Chapter 1",
    "Deathless Summit",
    "All Golden Strawberries",
  ],
  "Dark Souls III": [
    "Soul Level 1",
    "No hits",
    "All bosses",
    "Soul Level 1 Nameless King",
    "Hitless, all bosses",
    "Any%",
    "No rolling",
    "Deathless",
  ],
};

/**
 * The texts of a list whose words start with each typed word, in the list's order, at most 8.
 * @param text what was typed
 * @param texts the list, the most played first
 * @returns at most 8 texts; the first 8 for a text without a key's word
 */
function matching(text: string, texts: readonly string[]): string[] {
  const typed = catalogKey(text).split(" ").filter(Boolean);
  return texts
    .filter((name) => {
      const words = catalogKey(name).split(" ");
      return typed.every(word => words.some(w => w.startsWith(word)));
    })
    .slice(0, MAX_SUGGESTIONS);
}

/**
 * The names the server would answer for a typed text.
 * @param text what was typed
 * @param games the Catalog's Games, the most played first
 * @returns at most 8 names
 */
export function suggestedGames(text: string, games: readonly string[] = CATALOG_GAMES): string[] {
  if (!catalogKey(text))
    return [];
  return matching(text, games);
}

/**
 * The Win Conditions the server would answer for a game and a typed text.
 * @param game the game in the game field, known by its key
 * @param text what was typed in the Win Condition field
 * @returns at most 8 Win Conditions; none for a game the boards have none of
 */
export function suggestedWinConditions(game: string, text: string): string[] {
  const known = Object.keys(CATALOG_WIN_CONDITIONS).find(name => catalogKey(name) === catalogKey(game));
  return known
    ? matching(text, CATALOG_WIN_CONDITIONS[known]!)
    : [];
}

/**
 * A Catalog that answers from the boards' Games and Win Conditions at once, and records each text it was asked for.
 * @param asked hears every game text asked for
 * @param askedWinConditions hears every game and Win Condition text asked for
 * @returns the Catalog
 */
export function fixtureCatalog(asked?: (text: string) => void, askedWinConditions?: (game: string, text: string) => void): Catalog {
  return {
    games: async (text) => {
      asked?.(text);
      return suggestedGames(text);
    },
    winConditions: async (game, text) => {
      askedWinConditions?.(game, text);
      return suggestedWinConditions(game, text);
    },
  };
}
