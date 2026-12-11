import type { Tx } from "./completion";
import { and, eq } from "drizzle-orm";
import { orderLocked, outOfOrder, playsInOrder } from "../../../shared/utils/gauntlet";
import { challenge, winnie } from "../schema";

// In order (#739, spec #698) on the server: inside a run write (`writeToRun`), whose lock on the Winnie's row keeps the
// order, the Run's played mark and In order from changing under it. The rule itself is the Gauntlet rule's
// (`shared/utils/gauntlet.ts`), which the Workspace predicts by.

/**
 * Reads what In order needs of a Winnie.
 * @param tx the run write's transaction
 * @param winnieId the Winnie written to
 * @returns its Game Mode, In order and whether its Run has been played
 */
async function inOrderOf(tx: Tx, winnieId: string) {
  const [row] = await tx.select({ gameMode: winnie.gameMode, inOrder: winnie.inOrder, runPlayed: winnie.runPlayed })
    .from(winnie)
    .where(eq(winnie.id, winnieId));
  return row!;
}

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

  if (!played.runPlayed) {
    await tx.update(winnie)
      .set({ runPlayed: true })
      .where(and(eq(winnie.id, winnieId), eq(winnie.runPlayed, false)));
  }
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
