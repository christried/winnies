import type { MessageKey, Translate } from "./translate";

/** What the Delete Winnie modal says when the delete failed (#187). Nothing was removed, so the button offers Try again. */
export const DELETE_WINNIE_ERROR: MessageKey = "workspace.deleteWinnie.error";

/**
 * The Delete Winnie modal's body: how many Challenges go with the Winnie, then that it cannot be undone (#187). One
 * message, its forms for none, one and more (spec #483).
 * @param t the Owner's translate function
 * @param challengeCount the Challenges of the Winnie
 * @returns the body text
 */
export function deleteWinnieBody(t: Translate, challengeCount: number): string {
  return t("workspace.deleteWinnie.body", { count: challengeCount }, challengeCount);
}
