import { and, eq, isNotNull, ne, sql } from "drizzle-orm";
import { db } from "..";
import { challenge, winnie } from "../schema";

// Last played (#569) in a write that starts the Total Timer: now when it was stopped, untouched when it ran already.
// A SET expression reads the row's old values, so `totalRunningSince` here is the one before the start.
const lastPlayedOnStart = sql`case when ${winnie.totalRunningSince} is null then now() else ${winnie.lastPlayedAt} end`;

/**
 * Query Function called when starting a Winnie timer (the total one). Resumes the Challenge Timers
 * that Pause Winnie remembered (#180).
 * @param winnieId The ID of the Winnie being started/continued.
 * @returns The touched Winnie rows — empty when it was complete or empty.
 */
export function startWinnieTimer(winnieId: string) {
  return db.transaction(async (tx) => {
    const started = await tx.update(winnie).set({
      // coalesce -> Postgres function to return the first argument that isn't NULL --> makes this IDEMPOTENT
      totalRunningSince: sql`coalesce(${winnie.totalRunningSince}, now())`,
      lastPlayedAt: lastPlayedOnStart,
    }).where(and(
      eq(winnie.id, winnieId),
      sql`exists (select 1 from ${challenge}
                  where ${challenge.winnieId} = ${winnie.id}
                    and ${challenge.status} <> 'won')`,
    )).returning({ id: winnie.id });

    if (started.length === 0)
      return started;

    // Winning drops the mark, so every marked Challenge is still Open
    await tx.update(challenge)
      .set({ runningSince: sql`coalesce(${challenge.runningSince}, now())`, status: "active" })
      .where(and(eq(challenge.winnieId, winnieId), eq(challenge.resumeOnStart, true), ne(challenge.status, "won")));

    await forgetPause(tx, winnieId);

    return started;
  });
}

// Drizzle does not export a transaction type, so derive it from db.transaction
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/**
 * Drops a Winnie's pause memory. Runs whenever its Total Timer starts, by any route.
 * @param tx The open transaction of the start.
 * @param winnieId The Winnie whose Total Timer starts.
 */
async function forgetPause(tx: Tx, winnieId: string) {
  await tx.update(challenge)
    .set({ resumeOnStart: false })
    .where(and(eq(challenge.winnieId, winnieId), eq(challenge.resumeOnStart, true)));
}

/**
 * Stops a Winnie's total timer and every running challenge timer under it, and remembers which
 * ones ran so that Start Winnie resumes them.
 * @param winnieId The Winnie being paused.
 * @returns The total-timer rows the stop touched.
 */
export function stopWinnieTimer(winnieId: string) {
  return db.transaction(async (tx) => {
    await tx.update(challenge)
      .set({
        accumulatedSeconds: sql`${challenge.accumulatedSeconds} + extract(epoch from (now() - ${challenge.runningSince}))::int`,
        runningSince: null,
        resumeOnStart: true,
      })
      .where(and(eq(challenge.winnieId, winnieId), isNotNull(challenge.runningSince)));

    return tx.update(winnie)
      .set({
        totalAccumulatedSeconds: sql`${winnie.totalAccumulatedSeconds} + extract(epoch from (now() - ${winnie.totalRunningSince}))::int`,
        totalRunningSince: null,
        // The Total Timer stops here: Last played (#569)
        lastPlayedAt: sql`now()`,
      })
      .where(and(eq(winnie.id, winnieId), isNotNull(winnie.totalRunningSince)))
      .returning({ id: winnie.id });
  });
}

/**
 * Query Function called when starting a single Challenge timer.
 * @param challengeId The ID of the challenge being started/continued.
 * @returns The started Challenge identified by its ID.
 */
export async function startChallengeTimer(challengeId: string) {
  const [startedChallenge] = await db.update(challenge).set({
    // coalesce -> Postgres function to return the first argument that isn't NULL --> makes this IDEMPOTENT
    runningSince: sql`coalesce(${challenge.runningSince}, now())`,
    status: "active",
  }).where(and(eq(challenge.id, challengeId), ne(challenge.status, "won"))).returning({ id: challenge.id });

  return startedChallenge;
}

/**
 * Query Function called when stopping a single Challenge timer.
 * @param challengeId The ID of the challenge being stopped.
 * @returns The stopped Challenge rows — empty when it was already stopped.
 */
export function stopChallengeTimer(challengeId: string) {
  return db.update(challenge).set(
    {
      // now() - runningSice give an interval
      // extract(epoch from ...) makes it a decimal
      accumulatedSeconds: sql`${challenge.accumulatedSeconds} + extract(epoch from (now() - ${challenge.runningSince}))::int`,
      runningSince: null,
    },
  ).where(and(
    eq(
      challenge.id,
      challengeId,
    ),
    isNotNull(challenge.runningSince),
  )).returning({ id: challenge.id });
}

/**
 * Starts a challenge timer and the Winnie's total timer in case that isn't running yet.
 * @param challengeId The challenge being started.
 * @returns The challenge row the start actually touched
 */
export function startChallengeAndWinnieTimers(challengeId: string) {
  return db.transaction(async (tx) => {
    const [startedChallenge] = await tx.update(challenge)
      .set({ runningSince: sql`coalesce(${challenge.runningSince}, now())`, status: "active" })
      .where(and(eq(challenge.id, challengeId), ne(challenge.status, "won")))
      .returning({ id: challenge.id, winnieId: challenge.winnieId });

    // No startedChallenge means the challenge was already won, so Winnie timer must not start
    if (!startedChallenge)
      return [];

    await tx.update(winnie)
      .set({ totalRunningSince: sql`coalesce(${winnie.totalRunningSince}, now())`, lastPlayedAt: lastPlayedOnStart })
      .where(eq(winnie.id, startedChallenge.winnieId));

    // Starting a Challenge while Paused starts only that one
    await forgetPause(tx, startedChallenge.winnieId);

    return [startedChallenge];
  });
}

/**
 * Resets a Challenge timer to 0, stopping it if it was running.
 * @param challengeId The challenge being reset.
 * @returns The updated Challenge row, or undefined when no row matched.
 */
export async function resetChallengeTimer(challengeId: string) {
  const [resetChallenge] = await db.update(challenge)
    .set({ accumulatedSeconds: 0, runningSince: null })
    .where(eq(challenge.id, challengeId))
    .returning();

  return resetChallenge;
}
