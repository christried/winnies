import type { db } from "..";
import { and, eq } from "drizzle-orm";
import { outOfOrder } from "../../../shared/utils/gauntlet";
import { challenge, winnie } from "../schema";

// A Gauntlet's Run played (#739, spec #698) on the server: what In order reads of a Winnie, the mark a play sets, and
// which timers Start Winnie may resume. Apart from the refusals (`in-order.ts`), so the timer queries take it without
// them.

// Drizzle does not export a transaction type, so derive it from db.transaction
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/**
 * Reads what In order needs of a Winnie.
 * @param tx the run write's transaction
 * @param winnieId the Winnie written to
 * @returns its Game Mode, In order and whether its Run has been played
 */
export async function inOrderOf(tx: Tx, winnieId: string) {
  const [row] = await tx.select({ gameMode: winnie.gameMode, inOrder: winnie.inOrder, runPlayed: winnie.runPlayed })
    .from(winnie)
    .where(eq(winnie.id, winnieId));
  return row!;
}

/**
 * Marks a Gauntlet's Run played, once.
 * @param tx the run write's transaction
 * @param winnieId the Gauntlet
 * @param played whether its Run has been played already
 * @param played.runPlayed whether its Run has been played already
 */
export async function markPlayed(tx: Tx, winnieId: string, played: { runPlayed: boolean }): Promise<void> {
  if (!played.runPlayed) {
    await tx.update(winnie)
      .set({ runPlayed: true })
      .where(and(eq(winnie.id, winnieId), eq(winnie.runPlayed, false)));
  }
}

/**
 * The Challenges whose timers Start Winnie resumes (#180): the ones Pause Winnie marked that are still Open, but In order
 * none locked behind the Challenge Up now, whose timer stays paused. A resumed timer is a Challenge Timer start, so it
 * plays a Gauntlet's Run.
 * @param tx the start's transaction, before any timer is resumed
 * @param winnieId the Winnie whose Total Timer starts
 * @returns the ids of the Challenges to resume
 */
export async function resumedOnStart(tx: Tx, winnieId: string): Promise<string[]> {
  const played = await inOrderOf(tx, winnieId);
  const challenges = await tx.select({
    id: challenge.id,
    pinned: challenge.pinned,
    status: challenge.status,
    position: challenge.position,
    resumeOnStart: challenge.resumeOnStart,
  })
    .from(challenge)
    .where(eq(challenge.winnieId, winnieId));
  const resumed = challenges
    .filter(row => row.resumeOnStart && row.status !== "won" && !outOfOrder(played, challenges, row.id))
    .map(row => row.id);
  if (resumed.length > 0 && played.gameMode === "gauntlet")
    await markPlayed(tx, winnieId, played);
  return resumed;
}
