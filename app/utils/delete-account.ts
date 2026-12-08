import type { LocationQuery } from "vue-router";
import type { Translate } from "./translate";

// Delete account on the Profile (#616, spec #602 stories 73 to 77). The delete's answer ends the session, and the
// browser loads the Landing afresh as a visitor's page; the toast that says the account is deleted cannot live through
// that load, so the Landing's address carries a mark that `plugins/account-deleted.client.ts` reads and takes away.

/** The query key and value of the mark. */
const MARK_KEY = "account";
const MARK_VALUE = "deleted";

/** Where an Owner lands once their account is deleted: the Landing, with the mark for the toast. */
export const ACCOUNT_DELETED_PATH = `/?${MARK_KEY}=${MARK_VALUE}`;

/**
 * Whether a page load is the Landing after a deleted account.
 * @param path the route's path
 * @param query the route's query
 * @returns true only on `/` with the mark
 */
export function isAccountDeletedReturn(path: string, query: LocationQuery | Record<string, unknown>): boolean {
  return path === "/" && query[MARK_KEY] === MARK_VALUE;
}

/**
 * The query without the mark, for the address once the toast shows.
 * @param query the route's query
 * @returns the same query, the mark taken out
 */
export function withoutAccountDeletedMark(query: LocationQuery): LocationQuery {
  const { [MARK_KEY]: _mark, ...rest } = query;
  return rest;
}

/**
 * The Delete account confirm's body: how many Winnies go with the account and that their Share Links and Overlays show
 * Gone, then that it cannot be undone. One message, its forms for none, one and more, as the Delete Winnie modal's.
 * @param t the Owner's translate function
 * @param winnieCount the Owner's Winnies
 * @returns the body text
 */
export function deleteAccountBody(t: Translate, winnieCount: number): string {
  return t("profile.deleteAccount.body", { count: winnieCount }, winnieCount);
}
