import type { Tx } from "./completion";
import { and, eq } from "drizzle-orm";
import { db } from "..";
import { challenge, winnie } from "../schema";

/**
 * Answers whether a Winnie belongs to a given user.
 * @param winnieId The Winnie the request wants to touch.
 * @param ownerId The signed-in user.
 * @returns True when the Winnie exists and that user owns it.
 */
export async function winnieBelongsTo(winnieId: string, ownerId: string) {
  const [row] = await db
    .select({ id: winnie.id })
    .from(winnie)
    .where(and(eq(winnie.id, winnieId), eq(winnie.ownerId, ownerId)))
    .limit(1);

  return Boolean(row);
}

/** What a write to a Winnie's run names: the Winnie itself, or one of its Challenges. */
export type RunTarget = { winnieId: string } | { challengeId: string };

/**
 * Runs a write to a Winnie's run for the signed-in Owner, in one transaction that first locks the Winnie's row and reads
 * it. A Winnie or Challenge that is another Owner's or gone is refused with `not-your-winnie` or `not-your-challenge`,
 * and a Given up Winnie with `winnie-given-up` (spec #165: its run stands still), before anything is written. Giving up
 * locks the same row (`giveUpWinnie`), so a write and a give up never cross: a write that came first is banked by the
 * give up, and one that came after finds the Winnie Given up.
 * @param target The Winnie, or the Challenge, the write is to.
 * @param ownerId The signed-in user.
 * @param write The write, in the open transaction, told the Winnie's id.
 * @returns What the write returned.
 */
export function writeToRun<T>(target: RunTarget, ownerId: string, write: (tx: Tx, winnieId: string) => Promise<T>): Promise<T> {
  return db.transaction(async (tx) => {
    const columns = { id: winnie.id, ownerId: winnie.ownerId, givenUpAt: winnie.givenUpAt };
    const [run] = "winnieId" in target
      ? await tx.select(columns)
          .from(winnie)
          .where(eq(winnie.id, target.winnieId))
          .for("no key update")
      : await tx.select(columns)
          .from(challenge)
          .innerJoin(winnie, eq(challenge.winnieId, winnie.id))
          .where(eq(challenge.id, target.challengeId))
          .for("no key update", { of: winnie });

    if (run?.ownerId !== ownerId) {
      throw apiError("winnieId" in target
        ? "not-your-winnie"
        : "not-your-challenge");
    }
    if (run.givenUpAt !== null)
      throw apiError("winnie-given-up");

    return write(tx, run.id);
  });
}
