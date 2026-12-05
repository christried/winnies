import type { ChallengeStatus } from "../constants";

/**
 * Degraded Challenge type with ordering relevant information only.
 */
export interface SortableChallenge {
  pinned: boolean;
  status: ChallengeStatus;
  position: number;
}

/**
 * The three Groups a Winnie's Challenges sort into, top to bottom (GLOSSARY: Group): Pinned (a Pinned Challenge that
 * is Open), Open (unpinned and Open) and Won (a Won Challenge, Pinned or not: a Pin survives the win, so un-winning
 * brings it back).
 */
export const CHALLENGE_GROUPS = ["pinned", "open", "won"] as const;

/** One of a Winnie's three Groups. */
export type Group = typeof CHALLENGE_GROUPS[number];

/**
 * Places a challenge into a group. A Challenge is only ever reordered among the Challenges of its own Group (#181).
 * @param challenge The challenge being placed: only whether it is Pinned and Won is read.
 * @returns its Group: pinned, open or won.
 */
export function groupOf(challenge: Pick<SortableChallenge, "pinned" | "status">): Group {
  if (challenge.status === "won")
    return "won";

  return challenge.pinned
    ? "pinned"
    : "open";
}

/**
 * Puts challenges into the correct order: Pinned > open > Won. A Won Pinned Challenge belongs to the Won Group and
 * stays pinned. Inside a group the order is the stored position, so pinning, winning and un-winning never rewrite it.
 * @param challenges The challenges to order.
 * @param group Places a challenge into its Group. A list that holds a row in the Group it is leaving passes its own (#521).
 * @returns A new array holding the same challenges with the correct order.
 */
export function sortChallenges<T extends SortableChallenge>(challenges: T[], group: (challenge: T) => Group = groupOf): T[] {
  const challengesCopy = [...challenges];

  return challengesCopy.sort((firstChallenge, secondChallenge) => {
    // Compares by Group, top to bottom
    const groupDifference = CHALLENGE_GROUPS.indexOf(group(firstChallenge)) - CHALLENGE_GROUPS.indexOf(group(secondChallenge));

    if (groupDifference !== 0)
      return groupDifference;

    return firstChallenge.position - secondChallenge.position;
  });
}
