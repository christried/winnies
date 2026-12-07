import type { Translate } from "./translate";

/**
 * The admin panel's Delete Owner confirm's body (#586): how many Winnies go with the Owner, then that it cannot be
 * undone. One message, its forms for none, one and more, as the Delete Winnie modal's (`delete-winnie.ts`).
 * @param t the Admin's translate function
 * @param winnieCount the Owner's Winnies
 * @returns the body text
 */
export function deleteOwnerBody(t: Translate, winnieCount: number): string {
  return t("admin.deleteOwner.body", { count: winnieCount }, winnieCount);
}
