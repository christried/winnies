import type { CatalogPointers } from "../db/queries/catalog";
import { eq } from "drizzle-orm";
import { isWinnieComplete } from "../../shared/utils/winnie-completion";
import { db } from "../db";
import { deletingChallengesOf, pointersFor } from "../db/queries/catalog";
import { followAloneSince } from "../db/queries/timer";
import { challenge, creation, winnie } from "../db/schema";
import { DUMMY_WINNIES } from "./dummy-winnies";

const HOUR_MS = 3_600_000;

// A timer that has run for `seconds` started that long before `now`; null is a stopped timer.
function startedAt(now: number, seconds: number | null): Date | null {
  return seconds === null
    ? null
    : new Date(now - seconds * 1000);
}

/**
 * Replaces one dev Owner's Winnies with the dummy set (#236).
 * The delete is by `ownerId` and nothing else: Challenges go by the cascade, and no other Owner's Winnies or Challenges
 * are touched. Ids and Share Links are new after every reset. The Owner's record of creations goes too, and the dummy set
 * adds none (it is older than 24 hours), so a reset leaves that Owner a whole Quota, as it always did. The dummy
 * Challenges point to their Games and Win Conditions as the app's do, and those of the old and the new Challenges are
 * named again.
 * @param ownerId The dev Owner `?as=` named.
 * @param now The reset's moment, in ms; the dummy set's offsets count back from it.
 */
export async function resetDummyWinnies(ownerId: string, now = Date.now()): Promise<void> {
  await db.transaction(tx => deletingChallengesOf(tx, { ownerId }, async (touched) => {
    await tx.delete(winnie).where(eq(winnie.ownerId, ownerId));
    await tx.delete(creation).where(eq(creation.ownerId, ownerId));

    for (const dummy of DUMMY_WINNIES) {
      const createdAt = new Date(now - dummy.createdHoursAgo * HOUR_MS);
      const [created] = await tx.insert(winnie)
        .values({
          name: dummy.name,
          ownerId,
          totalAccumulatedSeconds: dummy.totalAccumulatedSeconds,
          totalRunningSince: startedAt(now, dummy.runningForSeconds),
          // The app sets it in the write that completes a Winnie, so a Complete dummy has one
          firstCompletedAt: isWinnieComplete(dummy.challenges)
            ? createdAt
            : null,
          // The app sets it in every write that starts or stops the Total Timer, so a dummy whose Total Timer has run has one
          lastPlayedAt: dummy.totalAccumulatedSeconds > 0 || dummy.runningForSeconds !== null
            ? createdAt
            : null,
          createdAt,
          updatedAt: createdAt,
        })
        .returning({ id: winnie.id });

      const pointers: CatalogPointers[] = [];
      for (const c of dummy.challenges)
        pointers.push(await pointersFor(tx, c.game, c.spec));
      touched.push(...pointers);

      // drizzle rejects an empty `values`
      if (dummy.challenges.length > 0) {
        await tx.insert(challenge).values(dummy.challenges.map((c, position) => ({
          winnieId: created!.id,
          game: c.game,
          spec: c.spec,
          ...pointers[position]!,
          status: c.status,
          pinned: c.pinned,
          position,
          target: c.target,
          count: c.count,
          accumulatedSeconds: c.accumulatedSeconds,
          runningSince: startedAt(now, c.runningForSeconds),
          createdAt,
          updatedAt: createdAt,
        })));
      }
      // The app ends every write that starts a timer on it: a dummy whose Total Timer runs alone does so since the reset
      await followAloneSince(tx, created!.id);
    }
  }));
}
