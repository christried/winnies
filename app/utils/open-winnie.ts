/** The query parameter that names the Winnie the Workspace opens on (#490): read once, then taken off the address. */
export const OPEN_WINNIE_PARAM = "winnie";

/**
 * The Workspace's address with one of the Owner's Winnies selected: "Open my Winnie" opens it in a new tab.
 * @param winnieId the Winnie to select
 * @returns the path and query
 */
export function openWinnieHref(winnieId: string): string {
  return `/?${new URLSearchParams({ [OPEN_WINNIE_PARAM]: winnieId })}`;
}
