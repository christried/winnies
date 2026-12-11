import type { Tx } from "./completion";
import { eq } from "drizzle-orm";
import { retargetedChallenge } from "../../../shared/utils/counter";
import { orderLocked, outOfOrder, playsInOrder } from "../../../shared/utils/gauntlet";
import { challenge } from "../schema";
import { inOrderOf, markPlayed } from "./run-played";

// In order (#739, spec #698) on the server: inside a run write (`writeToRun`), whose lock on the Winnie's row keeps the
// order, the Run's played mark and In order from changing under it. The rule itself is the Gauntlet rule's
// (`shared/utils/gauntlet.ts`), which the Workspace predicts by.

/**
 * Plays a Challenge of a Winnie: a Challenge Timer start, a Won, a Counter change or a Loss. In order, an Open Challenge
 * other than the topmost Open one is refused with `out-of-order`. A Gauntlet's Run counts as played from then on, until
 * the Reset, which locks its order In order.
 * @param tx the run write's transaction, before the play is written
 * @param winnieId the Winnie written to
 * @param challengeId the Challenge played
 */
export async function playChallenge(tx: Tx, winnieId: string, challengeId: string): Promise<void> {
  const played = await inOrderOf(tx, winnieId);
  if (played.gameMode !== "gauntlet")
    return;

  if (playsInOrder(played)) {
    const challenges = await tx.select({
      id: challenge.id,
      pinned: challenge.pinned,
      status: challenge.status,
      position: challenge.position,
    })
      .from(challenge)
      .where(eq(challenge.winnieId, winnieId));
    if (outOfOrder(played, challenges, challengeId))
      throw apiError("out-of-order");
  }

  await markPlayed(tx, winnieId, played);
}

/**
 * Plays a Challenge when a new Target wins it: a Target is an edit, but one the count has reached sets Won, and a Won is
 * a play. In order it is refused on a locked Challenge (`out-of-order`), and it plays a Gauntlet's Run. A Target that
 * only un-wins, or leaves the status as it is, always goes through.
 * @param tx the run write's transaction, before the Target is written
 * @param winnieId the Winnie written to
 * @param challengeId the Challenge whose Target changes
 * @param target the new Target, 0 for none
 */
export async function playIfTargetWins(tx: Tx, winnieId: string, challengeId: string, target: number): Promise<void> {
  const [stored] = await tx.select({
    status: challenge.status,
    count: challenge.count,
    target: challenge.target,
    runningSince: challenge.runningSince,
  })
    .from(challenge)
    .where(eq(challenge.id, challengeId));
  if (stored && stored.status !== "won" && retargetedChallenge(stored, target).status === "won")
    await playChallenge(tx, winnieId, challengeId);
}

/**
 * Refuses a Pin while the Winnie plays In order: nothing is Pinned there.
 * @param tx the run write's transaction
 * @param winnieId the Winnie written to
 */
export async function refusePinInOrder(tx: Tx, winnieId: string): Promise<void> {
  if (playsInOrder(await inOrderOf(tx, winnieId)))
    throw apiError("pinned-in-order");
}

/**
 * Refuses a reorder while the order is locked: In order, once the Run has been played, until the Reset.
 * @param tx the run write's transaction
 * @param winnieId the Winnie written to
 */
export async function refuseLockedOrder(tx: Tx, winnieId: string): Promise<void> {
  if (orderLocked(await inOrderOf(tx, winnieId)))
    throw apiError("order-locked");
}
