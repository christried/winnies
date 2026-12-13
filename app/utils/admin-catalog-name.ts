// An Admin's fix of a name in the Catalog (spec #654, #704): of a Game or of a Win Condition, on the Game's page.

/** What a name is fixed or cleared on: a Game or a Win Condition, with the name shown now. */
export interface CatalogNameTarget {
  kind: "game" | "win-condition";
  id: string;
  name: string;
}

/**
 * The admin API's address that fixes or clears a name.
 * @param target the Game or the Win Condition
 * @returns the address to `PUT` `{ name }` to, null clearing it
 */
export function catalogNameAddress(target: CatalogNameTarget): string {
  return target.kind === "game"
    ? `/api/admin/catalog/games/${target.id}/name`
    : `/api/admin/catalog/win-conditions/${target.id}/name`;
}
