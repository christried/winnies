import type { Tx } from "./completion";
import { and, count, eq, sql } from "drizzle-orm";
import { resetChallengeAt, resetWinnieAt } from "../../../shared/utils/gauntlet";
import { challenge, winnie } from "../schema";
import { forgetWinners } from "./players";
import { writeEndedRun } from "./runs";
import { followAloneSince } from "./timer";

// A Challenge Timer's time now: its banked time and, while it runs, the time since it started. A SET expression reads
// the row's old values, so it is the time before the Reset's own write.
const challengeTimeNow = sql`${challenge.accumulatedSeconds} + coalesce(extract(epoch from (now() - ${challenge.runningSince}))::int, 0)`;
// The Total Timer's time now, the same way
const totalTimeNow = sql`${winnie.totalAccumulatedSeconds} + coalesce(extract(epoch from (now() - ${winnie.totalRunningSince}))::int, 0)`;

/** A Run as it stands when the Reset ends it, as the Reset post names it (spec #698, #738). */
export interface EndingRun {
  /** How long the Run lasted by the Total Timer, in seconds. */
  runSeconds: number;
  /** How many Challenges were Won in it. */
  wonInRun: number;
}

/**
 * Reads the Run the Reset is about to end, before `resetRun` changes anything: its length by the Total Timer and how
 * many Challenges were Won in it.
 * @param tx The open transaction of the Loss.
 * @param winnieId The Gauntlet whose Run ends.
 * @returns The Run's length and its Wons.
 */
export async function endingRun(tx: Tx, winnieId: string): Promise<EndingRun> {
  const [run] = await tx.select({ runSeconds: sql<number>`(${totalTimeNow} - ${winnie.runStartSeconds})::int` })
    .from(winnie)
    .where(eq(winnie.id, winnieId));
  const [won] = await tx.select({
    count: count(),
  })
    .from(challenge)
    .where(and(eq(challenge.winnieId, winnieId), eq(challenge.status, "won")));
  return {
    runSeconds: Math.max(run?.runSeconds ?? 0, 0),
    wonInRun: won?.count ?? 0,
  };
}

/**
 * The Reset (spec #698, #735): ends a Gauntlet's Run in the write of the Loss that took its last Life, which has counted
 * the Loss already, and begins the next one. Every Challenge is Open (active once its timer has run, as an un-win), its
 * Counter at zero, its Challenge Timer paused with its time banked and nothing to resume, no Loss in the new Run, and
 * the Run begun at its time now; the record of who won it goes, as an un-win forgets it (spec #481), but nobody is put
 * back on it as an un-win puts its Winners back (#856). The Winnie's Run
 * number goes up by one, the next Run begins at the Total Timer's time now and is not played yet. The Total Timer keeps
 * its time and runs on if it ran, alone now, so Still running? starts counting (#622). Totals, Notes, Pinned, the order
 * and the Players where they stand stay. The Run it ends is written into Runs first (#736). The fields are the Gauntlet
 * rule's (`resetChallengeAt`, `resetWinnieAt` in `shared/utils/gauntlet.ts`), from each timer's time now as the
 * database reads it; the Workspace predicts by the same rule.
 * @param tx The open transaction of the Loss (`writeToRun`, which has locked the Winnie's row).
 * @param winnieId The Gauntlet whose Run ends.
 * @param endedById The Challenge whose Loss took the last Life.
 * @returns The number of the Run that ended.
 */
export async function resetRun(tx: Tx, winnieId: string, endedById: string): Promise<number> {
  // The ended Run goes into Runs (#736) before anything below changes, read off the rows as the Loss left them
  await writeEndedRun(tx, winnieId, endedById, { total: totalTimeNow, challenge: challengeTimeNow });

  const won = await tx.select({ id: challenge.id })
    .from(challenge)
    .where(and(eq(challenge.winnieId, winnieId), eq(challenge.status, "won")));
  for (const { id } of won)
    await forgetWinners(tx, id);

  const timesNow = await tx.select({
    id: challenge.id,
    seconds: sql`${challengeTimeNow}`.mapWith(Number),
  })
    .from(challenge)
    .where(eq(challenge.winnieId, winnieId));
  for (const { id, seconds } of timesNow) {
    await tx.update(challenge)
      .set(resetChallengeAt(seconds))
      .where(eq(challenge.id, id));
  }

  const [ending] = await tx.select({
    runNumber: winnie.runNumber,
    totalSeconds: sql`${totalTimeNow}`.mapWith(Number),
  })
    .from(winnie)
    .where(eq(winnie.id, winnieId));
  if (ending) {
    await tx.update(winnie)
      .set(resetWinnieAt(ending, ending.totalSeconds))
      .where(eq(winnie.id, winnieId));
  }

  // Every Challenge Timer stopped: a running Total Timer runs alone from now
  await followAloneSince(tx, winnieId);

  return ending?.runNumber ?? 1;
}
