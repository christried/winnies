import type { MarkedRoute } from "./query-marker";
import { queryMarker } from "./query-marker";

/** The query marker that names the Winnie the Workspace opens on (#490): read once, then taken off the address. */
export const OPEN_WINNIE_PARAM = "winnie";

/** The Workspace's path: the only page that reads the marker. */
const WORKSPACE_PATH = "/";

/**
 * Whether an address is the Workspace's and carries the marker, in whatever form: it is then taken off.
 * @param route the current route
 * @returns true on `/` with the marker
 */
export function namesWinnie(route: Pick<MarkedRoute, "query"> & { path: string }): boolean {
  return route.path === WORKSPACE_PATH && OPEN_WINNIE_PARAM in route.query;
}

/**
 * The Winnie the Workspace's address names. Another page's address names none, whatever its query says.
 * @param route the current route
 * @returns the Winnie's id as the address gives it, not yet known to be one of the Owner's; undefined without one
 */
export function openedWinnie(route: Pick<MarkedRoute, "query"> & { path: string }): string | undefined {
  return namesWinnie(route)
    ? queryMarker(route, OPEN_WINNIE_PARAM)
    : undefined;
}

/**
 * The Workspace's address with one of the Owner's Winnies selected: "Open my Winnie" opens it in a new tab.
 * @param winnieId the Winnie to select
 * @returns the path and query
 */
export function openWinnieHref(winnieId: string): string {
  return `/?${new URLSearchParams({ [OPEN_WINNIE_PARAM]: winnieId })}`;
}
