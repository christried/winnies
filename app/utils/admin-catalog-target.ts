// What an Admin acts on in the Catalog, on a Game's page (spec #654): the Game or one of its Win Conditions, whose name
// is fixed or cleared (#704) or which is merged into another (#707).

/** A Game or a Win Condition an Admin acts on, with the name shown now. */
export interface CatalogTarget {
  kind: "game" | "win-condition";
  id: string;
  name: string;
}

/**
 * The admin API's address of a write on a Game or a Win Condition.
 * @param target the Game or the Win Condition
 * @param write `name`, to `PUT` `{ name }` to, null clearing it; `merge`, to `POST` `{ into }` to
 * @returns where the write goes
 */
export function catalogAddress(target: CatalogTarget, write: "name" | "merge"): string {
  return target.kind === "game"
    ? `/api/admin/catalog/games/${target.id}/${write}`
    : `/api/admin/catalog/win-conditions/${target.id}/${write}`;
}
