// A query marker: a parameter an address carries for one arrival, such as the Winnie "Open my Winnie" names (#490) or
// Play this myself!'s `play` (#492). The page reads it once and takes it out of the address, so a reload or a copied
// address arrives as any other visit does.

/** What a marker's reader needs of the route: `useRoute()` fits. */
export interface MarkedRoute {
  query: Record<string, unknown>;
  hash: string;
}

/**
 * Reads a marker's value.
 * @param route the current route
 * @param marker the parameter's name
 * @returns the value when the address carries the marker once with one; undefined otherwise
 */
export function queryMarker(route: Pick<MarkedRoute, "query">, marker: string): string | undefined {
  const value = route.query[marker];
  return typeof value === "string"
    ? value
    : undefined;
}

/**
 * The same address without the marker, for `router.replace`: every other parameter and the hash stay.
 * @param route the current route
 * @param marker the parameter's name
 * @returns the query and the hash to replace the address with
 */
export function withoutQueryMarker<Route extends MarkedRoute>(route: Route, marker: string): { query: Route["query"]; hash: string } {
  const { [marker]: _marker, ...query } = route.query;
  return { query, hash: route.hash };
}
