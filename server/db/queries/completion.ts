import { and, count, eq, isNotNull, isNull, sql } from "drizzle-orm";
import { db } from "..";
import { challenge, winnie } from "../schema";

/**
 * What a write that can complete a Winnie reports about the Winnie's first completed at.
 */
export interface CompletionResult {
  /** The Winnie's first completed at after the write. */
  firstCompletedAt: Date | null;
  /** Whether this write set it: the one time a Winnie's completion is celebrated. */
  firstCompletedNow: boolean;
}

/**
 * Wins a single Challenge and, if it was the last one, completes the whole Winnie.
 * @param challengeId The Challenge being won.
 * @returns The won challenge row with the Winnie's first completed at, or undefined when no row matched.
 */
export function winChallenge(challengeId: string) {
  return db.transaction(tx => winChallengeIn(tx, challengeId));
}

/**
 * Wins a single Challenge inside a write that is already open and, if it was the last one, completes the whole Winnie.
 * @param tx The open transaction of the write that wins the Challenge.
 * @param challengeId The Challenge being won.
 * @returns The won challenge row with the Winnie's first completed at, or undefined when no row matched.
 */
export async function winChallengeIn(tx: Tx, challengeId: string) {
  const [wonChallenge] = await tx.update(challenge)
    .set({
      status: "won",
      count: sql`case when ${challenge.target} > 0 then ${challenge.target} else ${challenge.count} end`,
      accumulatedSeconds: sql`${challenge.accumulatedSeconds} + coalesce(extract(epoch from (now() - ${challenge.runningSince}))::int, 0)`,
      runningSince: null,
      // A Won Challenge is not resumed by Start Winnie
      resumeOnStart: false,
    })
    .where(eq(challenge.id, challengeId))
    .returning();

  if (!wonChallenge)
    return undefined;

  const { complete, ...completion } = await completeIfAllWon(tx, wonChallenge.winnieId);

  return {
    ...wonChallenge,
    ...completion,
  };
}

/**
 * Completes a Winnie whose Challenges are all Won: stops every timer and sets its first completed at
 * while that is still empty. Does nothing to a Winnie with an Open Challenge or with none.
 * @param tx The open transaction of the write that may have completed the Winnie.
 * @param winnieId The Winnie that write touched.
 * @returns Whether the Winnie is Complete, and its first completed at.
 */
export async function completeIfAllWon(tx: Tx, winnieId: string): Promise<CompletionResult & { complete: boolean }> {
  const [countingData] = await tx
    .select({
      total: count(),
      open: count(sql`case when ${challenge.status} <> 'won' then 1 end`),
    })
    .from(challenge)
    .where(eq(challenge.winnieId, winnieId));

  // A Winnie without Challenges is not Complete
  const complete = Boolean(countingData && countingData.total > 0 && countingData.open === 0);

  if (complete) {
    await stopEverything(tx, winnieId);

    const [firstCompletion] = await tx.update(winnie)
      .set({ firstCompletedAt: sql`now()` })
      .where(and(eq(winnie.id, winnieId), isNull(winnie.firstCompletedAt)))
      .returning({ firstCompletedAt: winnie.firstCompletedAt });

    if (firstCompletion)
      return { complete, firstCompletedAt: firstCompletion.firstCompletedAt, firstCompletedNow: true };
  }

  const [current] = await tx
    .select({ firstCompletedAt: winnie.firstCompletedAt })
    .from(winnie)
    .where(eq(winnie.id, winnieId));

  return { complete, firstCompletedAt: current?.firstCompletedAt ?? null, firstCompletedNow: false };
}

/**
 * Reopens a Challenge without restarting its timer. Only a Won Challenge's Counter moves: un-winning
 * puts it one below its Target, so a Counter at its Target always means Won. A Challenge that isn't
 * Won has nothing to reverse and keeps its count (#210). In a Postgres UPDATE the SET expressions
 * read the row's old values, so `challenge.status` here is the status before this update.
 * @param challengeId The Challenge being un-won.
 * @returns The updated row, or undefined when no row matched.
 */
export async function unwinChallenge(challengeId: string) {
  const [reopenedChallenge] = await db.update(challenge)
    .set({
      status: sql`(case when ${challenge.accumulatedSeconds} > 0 then 'active' else 'todo' end)::challenge_status`,
      count: sql`case when ${challenge.status} = 'won' and ${challenge.target} > 0 then greatest(${challenge.target} - 1, 0) else ${challenge.count} end`,
    })
    .where(eq(challenge.id, challengeId))
    .returning();

  return reopenedChallenge;
}

// Drizzle does not export a transaction type, so derive it from db.transaction
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/**
 * Stops every timer on a Winnie and its challenges.
 * @param tx The open transaction — completion must not be split across two.
 * @param winnieId The Winnie that wants all of its timers stopped at once.
 */
export async function stopEverything(tx: Tx, winnieId: string) {
  await tx.update(challenge)
    .set({
      accumulatedSeconds: sql`${challenge.accumulatedSeconds} + extract(epoch from (now() - ${challenge.runningSince}))::int`,
      runningSince: null,
    })
    .where(and(eq(challenge.winnieId, winnieId), isNotNull(challenge.runningSince)));

  await tx.update(winnie)
    .set({
      totalAccumulatedSeconds: sql`${winnie.totalAccumulatedSeconds} + extract(epoch from (now() - ${winnie.totalRunningSince}))::int`,
      totalRunningSince: null,
      // The Total Timer stops here: Last played (#569). A Winnie whose Total Timer is stopped already keeps its own.
      lastPlayedAt: sql`now()`,
    })
    .where(and(eq(winnie.id, winnieId), isNotNull(winnie.totalRunningSince)));
}
