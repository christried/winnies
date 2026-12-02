/** What the Delete Winnie modal says when the delete failed (#187). Nothing was removed, so the button offers Try again. */
export const DELETE_WINNIE_ERROR = "Couldn’t delete this Winnie. Nothing was removed. Check your connection and try again.";

/**
 * The Delete Winnie modal's body: how many Challenges go with the Winnie, then that it cannot be undone (#187).
 * @param challengeCount the Challenges of the Winnie
 * @returns the body text
 */
export function deleteWinnieBody(challengeCount: number): string {
  const final = "This cannot be undone.";
  if (challengeCount === 0)
    return final;
  const challenges = challengeCount === 1
    ? "1 Challenge"
    : `${challengeCount} Challenges`;
  return `This also deletes its ${challenges}. ${final}`;
}
