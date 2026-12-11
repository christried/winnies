import type { LossStep } from "../../../shared/utils/losses";
import type { Tx } from "./completion";
import { eq, sql } from "drizzle-orm";
import { MAX_LOSSES } from "../../../shared/constants";
import { resetRefusal } from "../../../shared/utils/gauntlet";
import { lossRefusal } from "../../../shared/utils/losses";
import { challenge, winnie } from "../schema";
import { endingRun, resetRun } from "./reset";

/**
 * Records a Loss on a Challenge (+1) or takes one back (−1, the toast's Undo), under the Loss rule (`lossRefusal`). Only
 * `losses` changes: no timer, no Won, no Complete and no Last played (spec #603). In a Gauntlet (spec #698) the Loss
 * counts in the Run too (`runLosses`), so it costs a Life and its Undo gives it back. The Loss that takes the last Life
 * is the Reset (#735): it goes through only with the Owner's confirmation, and a confirmation goes through only on it
 * (`resetRefusal`); counted, it ends the Run in the same write (`resetRun`), read first for the Reset post (`endingRun`).
 * @param tx The open transaction of the write (`writeToRun`, which has checked the ownership).
 * @param challengeId The Challenge whose Losses move.
 * @param step 1 records a Loss, −1 undoes one.
 * @param confirmReset Whether a recorded Loss carries the Owner's confirmation of the Reset.
 * @returns The updated row, and for the Reset the Run it ended and how that Run stood (`ending`); undefined when no Challenge matched; a refusal throws
 * its 409.
 */
export async function stepLosses(tx: Tx, challengeId: string, step: LossStep, confirmReset = false) {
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
  let reset = false;
  if (step > 0) {
    // The Winnie's row is locked by the run write (`writeToRun`): no other Loss changes the Run meanwhile
    const challenges = gauntlet
      ? await tx.select({ id: challenge.id, runLosses: challenge.runLosses })
          .from(challenge)
          .where(eq(challenge.winnieId, current.winnieId))
      : [];
    const confirmation = resetRefusal(current, challenges, challengeId, confirmReset);
    if (confirmation)
      throw apiError(confirmation);
    reset = confirmReset;
  }

  const [row] = await tx.update(challenge)
    .set({
      losses: sql`${challenge.losses} + ${step}`,
      ...(gauntlet && { runLosses: sql`${challenge.runLosses} + ${step}` }),
    })
    .where(eq(challenge.id, challengeId))
    .returning();

  if (!row || !reset)
    return row;

  const ending = await endingRun(tx, current.winnieId);
  const endedRun = await resetRun(tx, current.winnieId, challengeId);
  const [after] = await tx.select().from(challenge).where(eq(challenge.id, challengeId));
  return after && { ...after, endedRun, ending };
}
