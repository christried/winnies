// The Catalog as the stories answer it (spec #213, boards 24a–d): a fixed list of Games, most played first, matched by
// the server's rule (every typed word starts a word of the Game's key), at most 8. A story that needs a slow or a failed
// answer gives its own.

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

/**
 * The names the server would answer for a typed text.
 * @param text what was typed
 * @param games the Catalog's Games, the most played first
 * @returns at most 8 names
 */
export function suggestedGames(text: string, games: readonly string[] = CATALOG_GAMES): string[] {
  const typed = catalogKey(text).split(" ").filter(Boolean);
  if (typed.length === 0)
    return [];
  return games
    .filter((name) => {
      const words = catalogKey(name).split(" ");
      return typed.every(word => words.some(w => w.startsWith(word)));
    })
    .slice(0, MAX_SUGGESTIONS);
}

/**
 * A Catalog that answers from the boards' Games at once, and records each text it was asked for.
 * @param asked hears every text asked for
 * @returns the Catalog
 */
export function fixtureCatalog(asked?: (text: string) => void): Catalog {
  return {
    games: async (text) => {
      asked?.(text);
      return suggestedGames(text);
    },
  };
}
