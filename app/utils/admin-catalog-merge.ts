import type { AdminWinCondition } from "../../shared/utils/admin-catalog";
import type { CatalogNameTarget } from "./admin-catalog-name";
import { MAX_SUGGESTIONS } from "../../shared/constants";
import { catalogKey } from "../../shared/utils/catalog-key";

// An Admin's merge in the Catalog (spec #654, #707), on a Game's page: the Game into another Game, or a Win Condition
// into another of the Game's. No import from Vue or Nuxt.

/** What a merge goes into: a Game or a Win Condition, by the name the Catalog shows it by. */
export interface CatalogChoice {
  id: string;
  name: string;
}

/**
 * The admin API's address that merges a Game or a Win Condition into another.
 * @param target the one merged away
 * @returns the address to `POST` `{ into }` to
 */
export function catalogMergeAddress(target: CatalogNameTarget): string {
  return target.kind === "game"
    ? `/api/admin/catalog/games/${target.id}/merge`
    : `/api/admin/catalog/win-conditions/${target.id}/merge`;
}

/**
 * Whether a name answers a typed text as the Catalog's suggestions match it: a word of its key starts with each typed
 * word, in any order. A text without a key's word keeps every name.
 * @param name the Win Condition's name
 * @param text what the Admin typed
 * @returns true when it answers
 */
function answers(name: string, text: string): boolean {
  const key = ` ${catalogKey(name)}`;
  return catalogKey(text).split(" ").filter(Boolean).every(word => key.includes(` ${word}`));
}

/**
 * The Win Conditions a Win Condition can be merged into: the Game's others that have a name ("No Win Condition" neither
 * merges nor takes another), those that answer the typed text, in the page's order, the most played first.
 * @param winConditions the Game's Win Conditions, as its page lists them
 * @param fromId the one merged away
 * @param text what the Admin typed in the choice's field
 * @returns at most `MAX_SUGGESTIONS` choices
 */
export function winConditionChoices(winConditions: readonly AdminWinCondition[], fromId: string, text: string): CatalogChoice[] {
  return winConditions
    .filter(one => one.id !== fromId && one.name && answers(one.name, text))
    .slice(0, MAX_SUGGESTIONS)
    .map(({ id, name }) => ({ id, name }));
}

/**
 * Whether a Win Condition can be merged into another: it has a name, and so does another of its Game.
 * @param winConditions the Game's Win Conditions
 * @param winCondition the one asked about
 * @returns true when its row offers the merge
 */
export function mergeableWinCondition(winConditions: readonly AdminWinCondition[], winCondition: AdminWinCondition): boolean {
  return Boolean(winCondition.name) && winConditions.some(one => one.id !== winCondition.id && one.name);
}
