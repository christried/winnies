import { and, eq, inArray, isNotNull, ne, sql } from "drizzle-orm";
import { db } from "..";
import { STILL_RUNNING_MINUTES } from "../../../shared/constants";
import { winnieState } from "../../../shared/utils/winnie-state";
import { challenge, winnie } from "../schema";
import { resumedOnStart } from "./run-played";

// Last played (#569) in a write that starts the Total Timer: now when it was stopped, untouched when it ran already.
// A SET expression reads the row's old values, so `totalRunningSince` here is the one before the start.
const lastPlayedOnStart = sql`case when ${winnie.totalRunningSince} is null then now() else ${winnie.lastPlayedAt} end`;

/**
 * Query Function called when starting a Winnie timer (the total one). Resumes the Challenge Timers
 * that Pause Winnie remembered (#180), but In order none locked behind the Challenge Up now; a resumed one plays a
 * Gauntlet's Run (#739).
 * @param tx The open transaction of the write (`writeToRun`).
 * @param winnieId The ID of the Winnie being started/continued.
 * @returns The touched Winnie rows — empty when it was complete or empty.
 */
export async function startWinnieTimer(tx: Tx, winnieId: string) {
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

  const resumed = await resumedOnStart(tx, winnieId);
  if (resumed.length > 0) {
    await tx.update(challenge)
      .set({ runningSince: sql`coalesce(${challenge.runningSince}, now())`, status: "active" })
      .where(inArray(challenge.id, resumed));
  }

  await forgetPause(tx, winnieId);
  await followAloneSince(tx, winnieId);

  return started;
}

// Drizzle does not export a transaction type, so derive it from db.transaction
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

// Whether one of the Winnie's Challenge Timers runs, in a write on the Winnie's row
const challengeTimerRuns = sql`exists (select 1 from ${challenge}
                                       where ${challenge.winnieId} = ${winnie.id}
                                         and ${challenge.runningSince} is not null)`;

// Whether the Winnie's Total Timer runs alone (Still running?, #622): it runs, there is an alone-since moment, and no
// Challenge Timer runs, which a moment left by a deployment from before the moments may not know
const runsAlone = and(isNotNull(winnie.totalRunningSince), isNotNull(winnie.totalAloneSince), sql`not ${challengeTimerRuns}`);

/**
 * Sets or clears a Winnie's alone-since moment (Still running?, #622) after its timers changed: every write that starts
 * or stops a timer ends on it, in the write's own transaction. While the Total Timer stands or a Challenge Timer runs
 * there is none. Otherwise it stays the moment it was, or becomes now, the write's moment. A moment from before the
 * Total Timer's start is a stale one, left by a deployment from before the column, and gives way to the start.
 * `aloneSinceAfter` (`shared/utils/still-running.ts`) is the same rule for what the Workspace predicts.
 * @param tx The open transaction of the write.
 * @param winnieId The Winnie whose timers the write changed.
 */
export async function followAloneSince(tx: Tx, winnieId: string) {
  await tx.update(winnie)
    .set({
      totalAloneSince: sql`case
        when ${winnie.totalRunningSince} is null then null
        when ${challengeTimerRuns} then null
        else greatest(coalesce(${winnie.totalAloneSince}, now()), ${winnie.totalRunningSince})
      end`,
    })
    .where(eq(winnie.id, winnieId));
}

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
 * @param tx The open transaction of the write (`writeToRun`).
 * @param winnieId The Winnie being paused.
 * @returns The total-timer rows the stop touched.
 */
export async function stopWinnieTimer(tx: Tx, winnieId: string) {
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
      // A stopped Total Timer does not run alone (#622)
      totalAloneSince: null,
      // The Total Timer stops here: Last played (#569)
      lastPlayedAt: sql`now()`,
    })
    .where(and(eq(winnie.id, winnieId), isNotNull(winnie.totalRunningSince)))
    .returning({ id: winnie.id });
}

/**
 * Gives a Running or Paused Winnie up (spec #165): every Challenge Timer and the Total Timer stop and bank their time,
 * as a pause does, but which ones ran is not remembered (picking it up again starts nothing), and an earlier pause's
 * memory goes too. Last played and the moment it was given up are set to now. The Total Timer keeps at least a second:
 * the Winnie has run, so picked up again it is Paused, also when it was given up in the half second after its first
 * start, which banks no whole second. The Quota is not touched.
 * @param winnieId The Winnie being given up.
 * @returns The Winnie's id, or undefined when it is not Running or Paused (Not started, Complete, Given up) or gone.
 */
export function giveUpWinnie(winnieId: string) {
  return db.transaction(async (tx) => {
    // Locked, so the Winnie state checked is the one given up: no other write of the Winnie's row lands in between
    const [locked] = await tx.select({ id: winnie.id }).from(winnie).where(eq(winnie.id, winnieId)).for("update");
    if (!locked)
      return undefined;
    const found = await tx.query.winnie.findFirst({
      where: eq(winnie.id, winnieId),
      columns: { totalAccumulatedSeconds: true, totalRunningSince: true, givenUpAt: true },
      with: {
        challenges: {
          columns: { status: true },
        },
      },
    });
    const state = found && winnieState(found);
    if (state !== "running" && state !== "paused")
      return undefined;

    await tx.update(challenge)
      .set({
        accumulatedSeconds: sql`${challenge.accumulatedSeconds} + extract(epoch from (now() - ${challenge.runningSince}))::int`,
        runningSince: null,
      })
      .where(and(eq(challenge.winnieId, winnieId), isNotNull(challenge.runningSince)));
    await forgetPause(tx, winnieId);

    await tx.update(winnie)
      .set({
        // A Paused Winnie's Total Timer has nothing to bank, and has a second at least already
        totalAccumulatedSeconds: sql`greatest(${winnie.totalAccumulatedSeconds} + coalesce(extract(epoch from (now() - ${winnie.totalRunningSince}))::int, 0), 1)`,
        totalRunningSince: null,
        totalAloneSince: null,
        lastPlayedAt: sql`now()`,
        givenUpAt: sql`now()`,
      })
      .where(eq(winnie.id, winnieId));

    return locked.id;
  });
}

/**
 * Picks a Given up Winnie up again (spec #165): it is Paused, with every timer and Last played as they were, so nothing
 * starts by itself. The Quota is not touched.
 * @param winnieId The Winnie being picked up again.
 * @returns The touched Winnie rows: empty when it is not Given up.
 */
export function pickUpWinnie(winnieId: string) {
  return db.update(winnie)
    .set({ givenUpAt: null })
    .where(and(eq(winnie.id, winnieId), isNotNull(winnie.givenUpAt)))
    .returning({ id: winnie.id });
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
 * @param tx The open transaction of the write (`writeToRun`).
 * @param challengeId The ID of the challenge being stopped.
 * @returns The stopped Challenge rows — empty when it was already stopped.
 */
export async function stopChallengeTimer(tx: Tx, challengeId: string) {
  const stopped = await tx.update(challenge).set(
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
  )).returning({ id: challenge.id, winnieId: challenge.winnieId });

  // The last running one leaves the Total Timer alone
  if (stopped[0])
    await followAloneSince(tx, stopped[0].winnieId);

  return stopped;
}

/**
 * Starts a challenge timer and the Winnie's total timer in case that isn't running yet.
 * @param tx The open transaction of the write (`writeToRun`).
 * @param challengeId The challenge being started.
 * @returns The challenge row the start actually touched
 */
export async function startChallengeAndWinnieTimers(tx: Tx, challengeId: string) {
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
  await followAloneSince(tx, startedChallenge.winnieId);

  return [startedChallenge];
}

/**
 * Resets a Challenge timer to 0, stopping it if it was running. In a Gauntlet (spec #698) it goes back to its time when
 * the Run began, so it clears only the Run's time and earlier Runs keep theirs; a Standard Winnie's Run begins at 0.
 * @param tx The open transaction of the write (`writeToRun`).
 * @param challengeId The challenge being reset.
 * @returns The updated Challenge row, or undefined when no row matched.
 */
export async function resetChallengeTimer(tx: Tx, challengeId: string) {
  const [resetChallenge] = await tx.update(challenge)
    .set({ accumulatedSeconds: sql`${challenge.runStartSeconds}`, runningSince: null })
    .where(eq(challenge.id, challengeId))
    .returning();

  // A reset stops a running Challenge Timer, which may have been the last one
  if (resetChallenge)
    await followAloneSince(tx, resetChallenge.winnieId);

  return resetChallenge;
}

/**
 * Pause from Still running? (#622): pauses a Winnie as of its alone-since moment. The Total Timer banks only up to that
 * moment and Last played is set to it, so the time it ran alone is taken back. Only the stored moment is taken: the
 * caller names the moment its question showed, and any other one pauses nothing, so nobody backdates further and a
 * question the timers have moved on from pauses nothing.
 * @param tx The open transaction of the write (`writeToRun`).
 * @param winnieId The Winnie being paused.
 * @param aloneSince The alone-since moment the question showed.
 * @returns The paused Winnie's row, or undefined when the moment is not the stored one.
 */
export async function pauseWinnieAsOfAloneSince(tx: Tx, winnieId: string, aloneSince: Date) {
  // Locked, so the moment compared is the one the pause banks to. The payload carries it in milliseconds, as read here.
  const [stored] = await tx.select({ totalAloneSince: winnie.totalAloneSince })
    .from(winnie)
    .where(eq(winnie.id, winnieId))
    .for("update");

  if (stored?.totalAloneSince?.getTime() !== aloneSince.getTime())
    return undefined;

  // The Total Timer runs alone, so there is no Challenge Timer to stop or to remember
  const [paused] = await tx.update(winnie)
    .set({
      totalAccumulatedSeconds: sql`${winnie.totalAccumulatedSeconds} + extract(epoch from (${winnie.totalAloneSince} - ${winnie.totalRunningSince}))::int`,
      totalRunningSince: null,
      lastPlayedAt: sql`${winnie.totalAloneSince}`,
      totalAloneSince: null,
    })
    .where(and(eq(winnie.id, winnieId), runsAlone))
    .returning({ id: winnie.id });

  return paused;
}

/**
 * Keep running (Still running?, #622): holds the question for 30 minutes from now, for every tab and device.
 * @param winnieId The Winnie whose question was answered.
 * @returns The touched rows: empty when its Total Timer does not run alone, which has no question to hold.
 */
export function holdStillRunning(winnieId: string) {
  return db.update(winnie)
    .set({ keepRunningUntil: sql`now() + make_interval(mins => ${STILL_RUNNING_MINUTES}::int)` })
    .where(and(eq(winnie.id, winnieId), runsAlone))
    .returning({ id: winnie.id });
}
