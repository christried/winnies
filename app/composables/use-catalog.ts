import type { InjectionKey, Ref } from "vue";
import { inject, provide } from "vue";

/**
 * What the Catalog suggests (spec #213): asked by the add row's and the edit card's comboboxes, answered by the server in
 * the app and by fixtures in a story. A request whose `signal` aborts is no longer wanted.
 */
export interface Catalog {
  /** The names of the Games a word of which starts with the typed text, the most played first, at most 8 (#679). */
  games: (text: string, signal: AbortSignal) => Promise<string[]>;
  /**
   * The Win Conditions played in the Game a game text matches, none for an unknown game; those a word of which starts
   * with the typed text, all with none typed. The most played first, at most 8 (#680).
   */
  winConditions: (game: string, text: string, signal: AbortSignal) => Promise<string[]>;
}

const CATALOG_KEY: InjectionKey<Catalog> = Symbol("catalog");

// Without a Catalog above it a field suggests nothing, and works as before.
const NO_CATALOG: Catalog = {
  games: async () => [],
  winConditions: async () => [],
};

/**
 * The list hands the Catalog to the add row and the edit cards below it.
 * @param catalog where the suggestions come from
 */
export function provideCatalog(catalog: Catalog) {
  provide(CATALOG_KEY, catalog);
}

/**
 * What a form's two fields suggest: the game field the Games, the Win Condition field the Win Conditions of the game the
 * form's game field holds as it is typed.
 * @param game the form's game field
 * @returns each field's `suggest`; without a Catalog above, suggestions of none
 */
export function useCatalog(game: Readonly<Ref<string>>) {
  const catalog = inject(CATALOG_KEY, NO_CATALOG);
  return {
    games: catalog.games,
    winConditions: (text: string, signal: AbortSignal) => catalog.winConditions(game.value, text, signal),
  };
}
