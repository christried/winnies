// The Genres' names a component test looks for (ADR 0014, #835): the list's, which the server answers and the tests
// hand in as the migrated Genres (`tests/support/genres.ts`), in the test's language, as `inLanguage` reads it.

import { migratedGenre } from "../../support/genres";
import { inLanguage } from "./words";

/**
 * A migrated Genre's name in the test's language. Called inside the test, after `mount`.
 * @param key the Genre's key
 * @returns its name
 */
export function genreName(key: string): string {
  return inLanguage(migratedGenre(key).name);
}
