import type { ChallengeStatus } from "../constants";

/**
 * Degraded Challenge type with ordering relevant information only.
 */
export interface SortableChallenge {
  pinned: boolean;
  status: ChallengeStatus;
  position: number;
}

// GROUPS:
// 0 = PINNED (a Pinned Challenge that is not won)
// 1 = RUNNING
// 2 = WON (a Won Challenge, Pinned or not: a Pin survives the win, so un-winning brings it back)

/**
 * Places a challenge into a group. A Challenge is only ever reordered among the Challenges of its own Group (#181).
 * @param challenge The challenge being placed.
 * @returns 0 for pinned, 1 for open, 2 for won.
 */
export function groupOf(challenge: SortableChallenge): number {
  if (challenge.status === "won")
    return 2;

  return challenge.pinned
    ? 0
    : 1;
}

/**
 * Puts challenges into the correct order: Pinned > open > Won. A Won Pinned Challenge belongs to the Won Group and
 * stays pinned. Inside a group the order is the stored position, so pinning, winning and un-winning never rewrite it.
 * @param challenges The challenges to order.
 * @returns A new array holding the same challenges with the correct order.
 */
export function sortChallenges<T extends SortableChallenge>(challenges: T[]): T[] {
  const challengesCopy = [...challenges];

  return challengesCopy.sort((firstChallenge, secondChallenge) => {
    // Compares by Group (0, 1 or 2)
    const groupDifference = groupOf(firstChallenge) - groupOf(secondChallenge);

    if (groupDifference !== 0)
      return groupDifference;

    return firstChallenge.position - secondChallenge.position;
  });
}
