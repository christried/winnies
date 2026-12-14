import type { SQL } from "drizzle-orm";
import type { CurrentRun, EndedRun, Runs } from "../../../shared/utils/runs";
import type { Tx } from "./completion";
import { and, desc, eq, sql } from "drizzle-orm";
import { db } from "..";
import { isGauntlet, livesLeft, runTimer } from "../../../shared/utils/gauntlet";
import { challenge, run, runChallenge, winnie } from "../schema";

// Runs (GLOSSARY.md, spec #698, #736): the record of a Gauntlet's ended Runs. The Reset writes the Run it ends
// (`writeEndedRun`); the Owner's read and the public one are the same (`findRuns`).

/**
 * Writes the Run a Reset ends, as the Loss left it and before the Reset changes anything: its length, the Total Timer's
 * time now less its time when the Run began; the Challenge whose Loss took the last Life and its game; and every
 * Challenge's part, its Challenge Timer's time now less its time when the Run began, its Losses in the Run, and Won,
 * ended (the Challenge that took the last Life) or Open.
 * @param tx The open transaction of the Reset, which has locked the Winnie's row.
 * @param winnieId The Gauntlet whose Run ends.
 * @param endedById The Challenge whose Loss took the last Life.
 * @param timeNow The Total Timer's and a Challenge Timer's time now, as the Reset reads them.
 * @param timeNow.total the Total Timer's
 * @param timeNow.challenge a Challenge Timer's
 */
export async function writeEndedRun(tx: Tx, winnieId: string, endedById: string, timeNow: { total: SQL; challenge: SQL }) {
  const [ending] = await tx.select({
    number: winnie.runNumber,
    seconds: sql`greatest(0, ${timeNow.total} - ${winnie.runStartSeconds})`.mapWith(Number),
  })
    .from(winnie)
    .where(eq(winnie.id, winnieId));
  if (!ending)
    return;

  const parts = await tx.select({
    challengeId: challenge.id,
    game: challenge.game,
    status: challenge.status,
    seconds: sql`greatest(0, ${timeNow.challenge} - ${challenge.runStartSeconds})`.mapWith(Number),
    losses: challenge.runLosses,
  })
    .from(challenge)
    .where(eq(challenge.winnieId, winnieId));

  const [written] = await tx.insert(run)
    .values({
      winnieId,
      number: ending.number,
      seconds: ending.seconds,
      endedById,
      endedByGame: parts.find(part => part.challengeId === endedById)?.game ?? "",
    })
    .returning({ id: run.id });

  if (parts.length > 0) {
    await tx.insert(runChallenge).values(parts.map(part => ({
      runId: written!.id,
      challengeId: part.challengeId,
      seconds: part.seconds,
      losses: part.losses,
      outcome: part.challengeId === endedById
        ? "ended" as const
        : part.status === "won"
          ? "won" as const
          : "open" as const,
    })));
  }
}

/**
 * Deletes a Winnie's ended Runs: a switch to Standard drops them.
 * @param tx The open transaction of the switch.
 * @param winnieId The Winnie whose Runs they are.
 */
export async function deleteRuns(tx: Tx, winnieId: string) {
  await tx.delete(run).where(eq(run.winnieId, winnieId));
}

/**
 * A timer's time in the current Run, as the Runs dialog counts it on: a timer that ran through the Reset counts from the
 * Reset on, its start moved on with it (#800).
 * @param accumulatedSeconds the timer's banked time
 * @param runningSince when it started running, or null when paused
 * @param runStartSeconds its time when the Run began
 * @returns the Run's banked time and when it runs from
 */
function currentRunTimer(accumulatedSeconds: number, runningSince: Date | null, runStartSeconds: number) {
  const timer = runTimer({ accumulatedSeconds, runningSince }, runStartSeconds);
  return {
    accumulatedSeconds: timer.accumulatedSeconds,
    runningSince: timer.runningSince === null
      ? null
      : new Date(timer.runningSince).toISOString(),
  };
}

/** What a read of Runs finds: a Gauntlet's Runs; null for a Winnie that plays Standard, which has none; undefined when there is no such Winnie. */
export type FoundRuns = Runs | null | undefined;

/**
 * Reads a Gauntlet's Runs: the current Run, running, and the ended ones, newest first.
 * @param winnieId The Winnie whose Runs they are.
 * @returns What the read found.
 */
export async function findRuns(winnieId: string): Promise<FoundRuns> {
  const found = await db.query.winnie.findFirst({
    where: eq(winnie.id, winnieId),
    columns: {
      gameMode: true,
      lives: true,
      livesPerChallenge: true,
      runNumber: true,
      runStartSeconds: true,
      totalAccumulatedSeconds: true,
      totalRunningSince: true,
    },
    with: {
      challenges: {
        orderBy: [challenge.position],
        columns: {
          id: true,
          game: true,
          status: true,
          position: true,
          runLosses: true,
          runStartSeconds: true,
          accumulatedSeconds: true,
          runningSince: true,
        },
      },
    },
  });
  if (!found)
    return undefined;
  if (!isGauntlet(found))
    return null;

  const total = currentRunTimer(found.totalAccumulatedSeconds, found.totalRunningSince, found.runStartSeconds);
  const current: CurrentRun = {
    number: found.runNumber,
    seconds: total.accumulatedSeconds,
    runningSince: total.runningSince,
    livesLeft: found.livesPerChallenge
      ? null
      : livesLeft(found, found.challenges),
    challenges: found.challenges.map((row) => {
      const timer = currentRunTimer(row.accumulatedSeconds, row.runningSince, row.runStartSeconds);
      return {
        challengeId: row.id,
        game: row.game,
        seconds: timer.accumulatedSeconds,
        runningSince: timer.runningSince,
        losses: row.runLosses,
        outcome: row.status === "won"
          ? "won"
          : "open",
      };
    }),
  };

  const ended = await db.query.run.findMany({
    where: eq(run.winnieId, winnieId),
    orderBy: [
      desc(run.number),
    ],
    with: {
      challenges: {
        with: {
          challenge: {
            columns: { game: true, position: true },
          },
        },
      },
    },
  });

  return {
    lives: found.lives,
    livesPerChallenge: found.livesPerChallenge,
    current,
    ended: ended.map((row): EndedRun => ({
      number: row.number,
      seconds: row.seconds,
      endedAt: row.endedAt.toISOString(),
      endedBy: row.endedByGame,
      challenges: row.challenges
        .toSorted((a, b) => a.challenge.position - b.challenge.position)
        .map(part => ({
          challengeId: part.challengeId,
          game: part.challenge.game,
          seconds: part.seconds,
          losses: part.losses,
          outcome: part.outcome,
        })),
    })),
  };
}

/**
 * A Gauntlet's Runs as the Owner's read and the public one answer them, alike: refused with `winnie-not-found` when
 * there is no such Winnie, and with `not-a-gauntlet` for one that plays Standard.
 * @param winnieId The Winnie whose Runs they are; undefined when a share code names none.
 * @returns Its Runs.
 */
export async function readRuns(winnieId: string | undefined): Promise<Runs> {
  const found: FoundRuns = winnieId === undefined
    ? undefined
    : await findRuns(winnieId);
  if (found === undefined)
    throw apiError("winnie-not-found");
  if (found === null)
    throw apiError("not-a-gauntlet");
  return found;
}

/**
 * A Gauntlet's last Reset, for the note under the card that a reload brings back (#735, #736) and the Shared View's
 * banner and the Overlay's card (#737): the Run before the current one, if it ended in a Reset.
 * @param within The transaction or database to read in.
 * @param winnieId The Gauntlet.
 * @param runNumber Its current Run.
 * @returns The Run it ended, the game that took the last Life and when, or null before the first Reset.
 */
export async function findLastReset(within: Tx | typeof db, winnieId: string, runNumber: number) {
  const [last] = await within.select({ endedRun: run.number, game: run.endedByGame, endedAt: run.endedAt })
    .from(run)
    .where(and(eq(run.winnieId, winnieId), eq(run.number, runNumber - 1)));
  return last ?? null;
}

/**
 * Finds the Winnie a share code names, for the public read of its Runs.
 * @param shareCode The share code, already checked.
 * @returns Its id, or undefined when no Winnie has it.
 */
export async function winnieIdByShareCode(shareCode: string): Promise<string | undefined> {
  const [found] = await db.select({ id: winnie.id })
    .from(winnie)
    .where(eq(winnie.shareCode, shareCode))
    .limit(1);
  return found?.id;
}
