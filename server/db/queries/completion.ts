import type { db } from "..";
import { and, count, eq, isNotNull, isNull, sql } from "drizzle-orm";
import { isGauntlet } from "../../../shared/utils/gauntlet";
import { challenge, winnie } from "../schema";
import { forgetWinners, putWinnersBack, recordWinners } from "./players";
import { noteWon } from "./time-checks";
import { followAloneSince } from "./timer";

/**
 * What a write that can complete a Winnie reports about the Winnie's first completed at.
 */
export interface CompletionResult {
  /** The Winnie's first completed at after the write. */
  firstCompletedAt: Date | null;
  /**
   * Whether this write made the Complete moment due, which is celebrated: a Standard Winnie's the one time it set first
   * completed at, a Gauntlet's the first time it is Complete in each Run (spec #698, `celebratedRun`).
   */
  firstCompletedNow: boolean;
}

/**
 * Runs a write that may move a Challenge to Won and, when it did, wins it in the same transaction, which
 * may complete the Winnie. Without a write, it wins the Challenge and, if it was the last one, completes the whole
 * Winnie. A Challenge that was Won already is won again as it was and completes nothing.
 * @param tx The open transaction of the write.
 * @param challengeId The Challenge the write moves.
 * @param write The write, which returns the updated row or undefined when no row matched.
 * @returns The updated row, a Won one with the Winnie's first completed at, or undefined when no row matched.
 */
export async function winWhenReached(tx: Tx, challengeId: string, write?: () => Promise<typeof challenge.$inferSelect | undefined>) {
  // Locked, so the status read is the one the write and this Won replace
  const [stored] = await tx.select({ status: challenge.status }).from(challenge).where(eq(challenge.id, challengeId)).for("update");
  const updatedChallenge = await write?.();

  if (write && updatedChallenge?.status !== "won")
    return updatedChallenge && await winnersBackIfReopened(tx, updatedChallenge, stored?.status === "won");

  return await winChallengeIn(tx, challengeId, stored?.status === "won") ?? updatedChallenge;
}

/**
 * Wins a single Challenge inside a write that is already open and, if it was the last one, completes the whole Winnie.
 * A Won that was not Won before sends the Challenge's Players back to the Bench, ends its All and records them as its
 * winners (spec #481, `recordWinners`).
 * @param tx The open transaction of the write that wins the Challenge.
 * @param challengeId The Challenge being won.
 * @param wasWon Whether the Challenge was Won before this write: winning a Won one again completes nothing.
 * @returns The won challenge row with the Winnie's first completed at and whether this write won it, or undefined when
 * no row matched.
 */
export async function winChallengeIn(tx: Tx, challengeId: string, wasWon: boolean) {
  // Its Players go back to the Bench, recorded as its winners, and its All ends (spec #481): only for a Won that was not
  // Won before. Before the Won's own update, so the row it answers has no All left.
  if (!wasWon)
    await recordWinners(tx, challengeId);

  const [wonChallenge] = await tx.update(challenge)
    .set({
      status: "won",
      // A Counter below its Target stands at it; one at or over it keeps its count, so a Won that stays Won keeps its Overshoot (#621)
      count: sql`case when ${challenge.target} > 0 then greatest(${challenge.count}, ${challenge.target}) else ${challenge.count} end`,
      accumulatedSeconds: sql`${challenge.accumulatedSeconds} + coalesce(extract(epoch from (now() - ${challenge.runningSince}))::int, 0)`,
      runningSince: null,
      // A Won Challenge is not resumed by Start Winnie
      resumeOnStart: false,
    })
    .where(eq(challenge.id, challengeId))
    .returning();

  if (!wonChallenge)
    return undefined;

  // Its Time check's place: a Won from Open waits from now (spec #654, #705)
  if (!wasWon)
    await noteWon(tx, challengeId);

  const { complete, ...completion } = await completeIfAllWon(tx, wonChallenge.winnieId, !wasWon);
  // The Won stopped its Challenge Timer, and a Winnie it completed has no timer left running (#622)
  await followAloneSince(tx, wonChallenge.winnieId);

  return {
    ...wonChallenge,
    ...completion,
    // A Won that was not Won before, also after an un-win: what the Discord notifications post (#624)
    wonNow: !wasWon,
  };
}

/**
 * Completes a Winnie whose Challenges are all Won: stops every timer, sets its first completed at
 * while that is still empty, and, when this write made it Complete, its Last played (GLOSSARY.md), also
 * when its Total Timer was stopped. A Gauntlet (spec #698) marks the Run it is Complete in as celebrated, once per Run, so
 * its Complete moment comes again after a Reset. Does nothing to a Winnie with an Open Challenge or with none.
 * @param tx The open transaction of the write that may have completed the Winnie.
 * @param winnieId The Winnie that write touched.
 * @param closedOpen Whether the write closed an Open Challenge, by winning it or by deleting it: only then did the
 * Winnie become Complete here, and not already have been.
 * @returns Whether the Winnie is Complete, and its first completed at.
 */
export async function completeIfAllWon(tx: Tx, winnieId: string, closedOpen: boolean): Promise<CompletionResult & { complete: boolean }> {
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

    if (closedOpen)
      await tx.update(winnie).set({ lastPlayedAt: sql`now()` }).where(eq(winnie.id, winnieId));

    const [firstCompletion] = await tx.update(winnie)
      .set({ firstCompletedAt: sql`now()` })
      .where(and(eq(winnie.id, winnieId), isNull(winnie.firstCompletedAt)))
      .returning({ firstCompletedAt: winnie.firstCompletedAt, gameMode: winnie.gameMode });
    // A Gauntlet's Run that has not been celebrated yet is now
    const [celebration] = await tx.update(winnie)
      .set({ celebratedRun: sql`${winnie.runNumber}` })
      .where(and(
        eq(winnie.id, winnieId),
        eq(winnie.gameMode, "gauntlet"),
        sql`${winnie.celebratedRun} is distinct from ${winnie.runNumber}`,
      ))
      .returning({ firstCompletedAt: winnie.firstCompletedAt });

    if (celebration)
      return { complete, firstCompletedAt: celebration.firstCompletedAt, firstCompletedNow: true };
    // A Gauntlet's is the celebration above, also the first time ever
    if (firstCompletion && !isGauntlet(firstCompletion))
      return { complete, firstCompletedAt: firstCompletion.firstCompletedAt, firstCompletedNow: true };
  }

  const [current] = await tx
    .select({ firstCompletedAt: winnie.firstCompletedAt })
    .from(winnie)
    .where(eq(winnie.id, winnieId));

  return { complete, firstCompletedAt: current?.firstCompletedAt ?? null, firstCompletedNow: false };
}

/**
 * Reopens a Challenge without restarting its timer, inside a write that is already open: the Owner's (`writeToRun`) or
 * the admin edit (#585). Its Winners go back on it where the Winnie's rules let them, and its record of winners goes
 * (`winnersBackOnUnwin`); nobody is pulled off the Challenge they play now. Only a Won Challenge's Counter moves: un-winning
 * puts it one below its Target, its Overshoot gone, so a Counter at or over its Target always means Won. A Challenge that isn't
 * Won has nothing to reverse and keeps its count (#210). In a Postgres UPDATE the SET expressions
 * read the row's old values, so `challenge.status` here is the status before this update.
 * @param tx The open transaction of the write.
 * @param challengeId The Challenge being un-won.
 * @returns The updated row, with All when it went back on it, or undefined when no row matched.
 */
export async function unwinChallengeIn(tx: Tx, challengeId: string) {
  const [reopenedChallenge] = await tx.update(challenge)
    .set({
      status: sql`(case when ${challenge.accumulatedSeconds} > 0 then 'active' else 'todo' end)::challenge_status`,
      count: sql`case when ${challenge.status} = 'won' and ${challenge.target} > 0 then greatest(${challenge.target} - 1, 0) else ${challenge.count} end`,
    })
    .where(eq(challenge.id, challengeId))
    .returning();

  return reopenedChallenge && winnersBackOnUnwin(tx, reopenedChallenge);
}

/**
 * Puts a Challenge's Winners back on it where a write took it from Won back to Open, by the Counter or by a Target over
 * its count, and forgets them, as an un-win does (#856, `winnersBackOnUnwin`).
 * @param tx The open transaction of the write.
 * @param reopened The Challenge as the write left it.
 * @param wasWon Whether the Challenge was Won before the write; the caller has made sure it is not Won after it.
 * @returns The row, with All when it went back on it.
 */
export async function winnersBackIfReopened<Row extends ChallengeRow>(tx: Tx, reopened: Row, wasWon: boolean): Promise<Row> {
  return wasWon
    ? winnersBackOnUnwin(tx, reopened)
    : reopened;
}

/**
 * What every un-win does to who won the Challenge (#856): its Winners go back on it where the Winnie's rules let them
 * (`putWinnersBack`), then they are forgotten (spec #481). Nobody is pulled off the Challenge they play now. A Reset
 * forgets them without this.
 * @param tx The un-win's transaction.
 * @param reopened The Challenge as the un-win left it.
 * @returns The row, with All when it went back on it, so the answer shows it.
 */
async function winnersBackOnUnwin<Row extends ChallengeRow>(tx: Tx, reopened: Row): Promise<Row> {
  const allBack = await putWinnersBack(tx, reopened.id);
  await forgetWinners(tx, reopened.id);
  return allBack
    ? { ...reopened, allPlayers: true }
    : reopened;
}

/** A Challenge as stored. */
type ChallengeRow = typeof challenge.$inferSelect;

/** An open transaction. Drizzle does not export its type, so it is derived from db.transaction. */
export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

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
      // A stopped Total Timer does not run alone (#622)
      totalAloneSince: null,
    })
    .where(and(eq(winnie.id, winnieId), isNotNull(winnie.totalRunningSince)));
}
