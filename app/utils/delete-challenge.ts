import type { ChallengeStatus } from "../../shared/constants";

/** What the Delete Challenge modal says when the delete failed (#187). Nothing was removed, so the button offers Try again. */
export const DELETE_CHALLENGE_ERROR = "Couldn’t delete this Challenge. Nothing was removed. Check your connection and try again.";

/** A Challenge as the Delete Challenge modal's rules read it. */
export interface DeletableChallenge {
  /** The Challenge's id */
  id: string;
  /** Open or Won */
  status: ChallengeStatus;
}

/**
 * Whether deleting the Challenge would complete the Winnie (#177, #182): it is the last Open Challenge and a Won one
 * remains. A Winnie that was Complete before counts too: its *first completed at* only decides whether it celebrates.
 * @param id the Challenge to delete
 * @param challenges every Challenge of the Winnie, the one to delete included
 * @returns true when the modal shows its "Delete and complete" variant
 */
export function deleteCompletes(id: string, challenges: DeletableChallenge[]): boolean {
  const deleted = challenges.find(challenge => challenge.id === id);
  const rest = challenges.filter(challenge => challenge.id !== id);
  return !!deleted && deleted.status !== "won"
    && rest.length > 0
    && rest.every(challenge => challenge.status === "won");
}

/**
 * The Delete Challenge modal's body (#187): what goes with the Challenge, then that it cannot be undone. The variant
 * first says that the Winnie becomes Complete and the Total Timer stops.
 * @param counter the Challenge has a Counter, which goes with it
 * @param completes the delete completes the Winnie: its name, for the variant's sentence
 * @returns the body text
 */
export function deleteChallengeBody(counter: boolean, completes?: string): string {
  const goes = counter
    ? "Its timer and Counter go with it. This cannot be undone."
    : "Its timer goes with it. This cannot be undone.";
  if (completes === undefined)
    return goes;
  return `It’s the last Challenge left to win, so ${completes} becomes Complete and the Total Timer stops. ${goes}`;
}

/**
 * Where the focus goes after a delete (#186): the next row, else the previous row, else none (the caller then focuses
 * the add row).
 * @param id the deleted Challenge
 * @param order the rows' ids in the order the list shows them, before the delete
 * @returns the id of the row whose menu button takes the focus, or null for the add row
 */
export function focusAfterDelete(id: string, order: string[]): string | null {
  const index = order.indexOf(id);
  return order[index + 1] ?? order[index - 1] ?? null;
}
