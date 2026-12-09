import type { Tx } from "./completion";
import { eq } from "drizzle-orm";
import { challenge } from "../schema";

/**
 * Rewrites every position in a Winnie so the given order becomes the stored one.
 * @param tx The open transaction of the write (`writeToRun`).
 * @param winnieId The Winnie whose challenges are being reordered.
 * @param ids Every challenge id in the Winnie, in the order to store.
 * @returns Only a Promise that throws when the ids do not match the Winnie exactly.
 */
export async function reorderChallenges(tx: Tx, winnieId: string, ids: string[]) {
  const existindIds = await tx.select({ id: challenge.id })
    .from(challenge)
    .where(eq(challenge.winnieId, winnieId));

  const isSameSetOfIds = existindIds.length === ids.length
    && existindIds.every(row => ids.includes(row.id));

  if (!isSameSetOfIds)
    throw apiError("order-mismatch");

  for (const [index, id] of ids.entries()) {
    await tx.update(challenge)
      .set({ position: index })
      .where(eq(challenge.id, id));
  }
}
