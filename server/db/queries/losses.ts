import type { LossStep } from "../../../shared/utils/losses";
import type { Tx } from "./completion";
import { eq, sql } from "drizzle-orm";
import { MAX_LOSSES } from "../../../shared/constants";
import { isResetLoss } from "../../../shared/utils/gauntlet";
import { lossRefusal } from "../../../shared/utils/losses";
import { challenge, winnie } from "../schema";

/**
 * Records a Loss on a Challenge (+1) or takes one back (−1, the toast's Undo), under the Loss rule (`lossRefusal`). Only
 * `losses` changes: no timer, no Won, no Complete and no Last played (spec #603). In a Gauntlet (spec #698) the Loss
 * counts in the Run too (`runLosses`), so it costs a Life and its Undo gives it back; the Loss that would take the last
 * Life is the Reset (`isResetLoss`), refused until the Reset is built (#735).
 * @param tx The open transaction of the write (`writeToRun`, which has checked the ownership).
 * @param challengeId The Challenge whose Losses move.
 * @param step 1 records a Loss, −1 undoes one.
 * @returns The updated row, or undefined when no Challenge matched; a refusal throws its 409.
 */
export async function stepLosses(tx: Tx, challengeId: string, step: LossStep) {
  // Locked for the write, so two presses at once each see the other's Loss
  const [current] = await tx
    .select({
      winnieId: challenge.winnieId,
      status: challenge.status,
      losses: challenge.losses,
      runLosses: challenge.runLosses,
      gameMode: winnie.gameMode,
      trackLosses: winnie.trackLosses,
      lives: winnie.lives,
      livesPerChallenge: winnie.livesPerChallenge,
    })
    .from(challenge)
    .innerJoin(winnie, eq(challenge.winnieId, winnie.id))
    .where(eq(challenge.id, challengeId))
    .for("update", { of: challenge });

  if (!current)
    return undefined;

  const refusal = lossRefusal(current, current, step);
  if (refusal) {
    throw apiError(refusal, refusal === "losses-at-most"
      ? { limit: MAX_LOSSES }
      : {});
  }

  const gauntlet = current.gameMode === "gauntlet";
  if (gauntlet && step > 0) {
    // The Winnie's row is locked by the run write (`writeToRun`): no other Loss changes the Run meanwhile
    const challenges = await tx.select({ id: challenge.id, runLosses: challenge.runLosses })
      .from(challenge)
      .where(eq(challenge.winnieId, current.winnieId));
    if (isResetLoss(current, challenges, challengeId))
      throw apiError("reset-not-confirmed");
  }

  const [row] = await tx.update(challenge)
    .set({
      losses: sql`${challenge.losses} + ${step}`,
      ...(gauntlet && { runLosses: sql`${challenge.runLosses} + ${step}` }),
    })
    .where(eq(challenge.id, challengeId))
    .returning();

  return row;
}
