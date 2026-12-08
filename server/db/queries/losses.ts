import type { LossStep } from "../../../shared/utils/losses";
import { eq, sql } from "drizzle-orm";
import { db } from "..";
import { MAX_LOSSES } from "../../../shared/constants";
import { lossRefusal } from "../../../shared/utils/losses";
import { challenge, winnie } from "../schema";

/**
 * Records a Loss on a Challenge (+1) or takes one back (−1, the toast's Undo), under the Loss rule (`lossRefusal`). Only
 * `losses` changes: no timer, no Won, no Complete and no Last played (spec #603).
 * @param challengeId The Challenge, whose ownership the route has checked.
 * @param step 1 records a Loss, −1 undoes one.
 * @returns The updated row, or undefined when no Challenge matched; a refusal throws its 409.
 */
export function stepLosses(challengeId: string, step: LossStep) {
  return db.transaction(async (tx) => {
    // Locked for the write, so two presses at once each see the other's Loss
    const [current] = await tx
      .select({ status: challenge.status, losses: challenge.losses, trackLosses: winnie.trackLosses })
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

    const [row] = await tx.update(challenge)
      .set({ losses: sql`${challenge.losses} + ${step}` })
      .where(eq(challenge.id, challengeId))
      .returning();

    return row;
  });
}
