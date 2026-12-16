import type { SQL } from "drizzle-orm";
import type { TimeCheckResult } from "../../../shared/constants";
import type { AdminPart, AdminTimeCheck, AdminTimeCheckGiven } from "../../../shared/utils/admin-catalog";
import type { Tx } from "./completion";
import { and, eq, isNull, ne, notExists, or, sql } from "drizzle-orm";
import { db } from "..";
import { ADMIN_PART_SIZE } from "../../../shared/constants";
import { unitsOf } from "../../../shared/utils/expected-time";
import { challenge, countedTime, game, timeCheck, winCondition, winnie } from "../schema";
import { gameName, realPlay, winConditionName } from "./catalog";

// The Time checks and the Expected time (ADR 0012, spec #654, #705). Nothing here checks who asks: the admin routes that
// read and give them are `defineAdminEventHandler`s, and no Owner's or Viewer's route reads anything of it.
//
// Whether a Challenge waits, and whether a counted time counts, is read off the Challenge as it is now, never kept up by
// the writes that change it: a Won, an un-win, a Challenge Timer's reset, a Gauntlet's Reset, an edit that points it to
// another Variant and an Admin's Review all change what is read here without knowing of it.

/**
 * A Challenge's time, as its Workspace shows it: its Challenge Timer's time, in a Gauntlet the time in the current Run
 * (spec #698), which a Reset begins again. A Won Challenge's timer does not run.
 */
const challengeTime = sql<number>`greatest(${challenge.accumulatedSeconds} - ${challenge.runStartSeconds}, 0)`;

/**
 * Whether a Challenge waits for its Time check: it is Won, its time is more than 0, it is no dev Owner's (#831), neither
 * its Game nor its Variant is Rejected, and it has no check given for its time in its Variant. The query joins the
 * Challenge's Game and Variant.
 */
const waits = and(
  eq(challenge.status, "won"),
  realPlay,
  sql`${challengeTime} > 0`,
  ne(game.review, "rejected"),
  ne(winCondition.review, "rejected"),
  notExists(db.select({ challengeId: timeCheck.challengeId })
    .from(timeCheck)
    .where(and(
      eq(timeCheck.challengeId, challenge.id),
      eq(timeCheck.seconds, challengeTime),
      eq(timeCheck.winConditionId, challenge.winConditionId),
    ))),
);

/**
 * Notes that a Challenge was Won from Open just now, for the order of the Time checks: the one that waits longest
 * first. Inside the Won's own write (`winChallengeIn`).
 * @param tx The open transaction of the Won.
 * @param challengeId The Challenge the Won is of.
 */
export async function noteWon(tx: Tx, challengeId: string) {
  await tx.insert(timeCheck)
    .values({ challengeId, wonAt: sql`now()` })
    .onConflictDoUpdate({
      target: timeCheck.challengeId,
      set: { wonAt: sql`now()` },
    });
}

/**
 * The counted times that count of each Variant that has one (ADR 0012): how many, their median per Unit (ADR 0016,
 * `medianPerUnit`), the mean of the middle two for an even number, rounded to the second, and whether any came from a
 * Challenge with a Counter, which makes the Variant Countable until an Admin chooses (`isCountable`). A counted time
 * counts while its Challenge is deleted, or is Won with the time and in the Variant it was counted for.
 * @returns the subquery, by Variant
 */
export function countingTimes() {
  return db.select({
    winConditionId: countedTime.winConditionId,
    countedTimeCount: sql<number>`count(*)::int`.as("counted_time_count"),
    medianSeconds: sql<number>`round(percentile_cont(0.5) within group (order by ${countedTime.seconds}::numeric / ${countedTime.units})::numeric)::int`.as("median_seconds"),
    anyCounter: sql<boolean>`bool_or(${countedTime.counter})`.as("any_counter"),
  })
    .from(countedTime)
    .leftJoin(challenge, eq(challenge.id, countedTime.challengeId))
    .where(or(
      isNull(countedTime.challengeId),
      and(
        eq(challenge.status, "won"),
        eq(challengeTime, countedTime.seconds),
        eq(challenge.winConditionId, countedTime.winConditionId),
        realPlay,
      ),
    ))
    .groupBy(countedTime.winConditionId)
    .as("counting");
}

/** The counted times of the Variants, as `countingTimes` answers them. */
type Counting = ReturnType<typeof countingTimes>;

/**
 * What a Variant's Expected time is (GLOSSARY.md): an Admin's own (#706) whatever is counted, else the median of
 * its counted times per Unit, none without either; how many counted times count; and whether it is Countable (ADR 0016,
 * `isCountable`), its Expected time then being for one Unit of a Counter: the Admin's choice, else whether a counted
 * time that counts came from a Challenge with a Counter. The one place the Expected time is made: the query joins the
 * Variant and, left, its counted times.
 * @param counting the counted times, as `countingTimes` answers them
 * @returns the fields to select
 */
export function expectedTimeOf(counting: Counting) {
  return {
    countedTimeCount: sql<number>`coalesce(${counting.countedTimeCount}, 0)`,
    expectedSeconds: sql<number | null>`coalesce(${winCondition.adminExpectedSeconds}, ${counting.medianSeconds})`,
    countable: sql<boolean>`coalesce(${winCondition.adminCountable}, ${counting.anyCounter}, false)`,
  };
}

/**
 * What the Expected time of a Variant is made of (#706), for the Admin who sets it: the median of its counted
 * times, none without one, and the Admin's own, none when they have not set it. Same joins as `expectedTimeOf`.
 * @param counting the counted times, as `countingTimes` answers them
 * @returns the fields to select
 */
export function expectedTimePartsOf(counting: Counting) {
  return {
    medianSeconds: sql<number | null>`${counting.medianSeconds}`,
    adminExpectedSeconds: sql<number | null>`${winCondition.adminExpectedSeconds}`,
  };
}

/**
 * How many Time checks wait (#705), for the count on the admin panel's nav.
 * @param gameId only those of this Game's Challenges; none counts all
 * @returns the number of Challenges that wait
 */
export async function countOpenTimeChecks(gameId?: string): Promise<number> {
  const [open] = await db.select({ count: sql<number>`count(*)::int` })
    .from(challenge)
    .innerJoin(game, eq(game.id, challenge.gameId))
    .innerJoin(winCondition, eq(winCondition.id, challenge.winConditionId))
    .where(and(
      waits,
      gameId === undefined
        ? undefined
        : eq(challenge.gameId, gameId),
    ));
  return open!.count;
}

/** A Time check's place in the list's order, as the list reads it: its Game's relevance, its Won and its id. */
interface Place {
  ownerCount: number;
  challengeCount: number;
  gameName: string;
  gameId: string;
  wonAt: string;
  createdAt: string;
  id: string;
}

/**
 * Challenges with what a Time check shows of them, those the condition keeps, in the list's order: their Game's relevance
 * as the list of Games has it (the most distinct Owners first, then the most Challenges, then by name), then the one
 * that waits longest (Won longest ago, one Won before Backstage first), then by id.
 * @param where which Challenges
 * @param after the place of the row a part starts after, for a part after it
 * @returns the query, each row with its place
 */
function timeChecks(where: SQL | undefined, after?: Place) {
  const played = db.select({
    gameId: challenge.gameId,
    ownerCount: sql<number>`count(distinct ${winnie.ownerId})::int`.as("owner_count"),
    challengeCount: sql<number>`count(*)::int`.as("challenge_count"),
  })
    .from(challenge)
    .innerJoin(winnie, eq(winnie.id, challenge.winnieId))
    .where(realPlay)
    .groupBy(challenge.gameId)
    .as("played");
  const counting = countingTimes();
  const wonAt = sql`coalesce(${timeCheck.wonAt}, '-infinity')`;

  return db.select({
    row: {
      id: challenge.id,
      game: challenge.game,
      spec: challenge.spec,
      gameName,
      winConditionName,
      winConditionId: challenge.winConditionId,
      seconds: challengeTime,
      count: challenge.count,
      target: challenge.target,
      winnieId: challenge.winnieId,
      ...expectedTimeOf(counting),
    },
    // A timestamp goes through as text, which keeps its microseconds
    place: {
      ownerCount: played.ownerCount,
      challengeCount: played.challengeCount,
      gameName,
      gameId: game.id,
      wonAt: sql<string>`${wonAt}::text`,
      createdAt: sql<string>`${challenge.createdAt}::text`,
      id: challenge.id,
    },
  })
    .from(challenge)
    .innerJoin(game, eq(game.id, challenge.gameId))
    .innerJoin(winCondition, eq(winCondition.id, challenge.winConditionId))
    .innerJoin(played, eq(played.gameId, challenge.gameId))
    .leftJoin(timeCheck, eq(timeCheck.challengeId, challenge.id))
    .leftJoin(counting, eq(counting.winConditionId, challenge.winConditionId))
    .where(and(
      where,
      after
      // The order as one row: the counts negated, so every part of it is ascending
        ? sql`(-${played.ownerCount}, -${played.challengeCount}, ${gameName} collate "und-x-icu", ${game.id}, ${wonAt}, ${challenge.createdAt}, ${challenge.id}) > (${-after.ownerCount}::int, ${-after.challengeCount}::int, ${after.gameName}::text collate "und-x-icu", ${after.gameId}::uuid, ${after.wonAt}::timestamptz, ${after.createdAt}::timestamptz, ${after.id}::uuid)`
        : undefined,
    ))
    .orderBy(
      sql`${played.ownerCount} desc`,
      sql`${played.challengeCount} desc`,
      sql`${gameName} collate "und-x-icu"`,
      game.id,
      wonAt,
      challenge.createdAt,
      challenge.id,
    );
}

/**
 * A part of the Catalog's list of Time checks (#705): the Challenges that wait, in the list's order (`timeChecks`),
 * `ADMIN_PART_SIZE` at a time.
 * @param query what the list shows
 * @param query.after the Challenge the part starts after, by its place in the order now, whether it waits or not: the
 *   last row the Admin was shown. A Challenge deleted since starts the list again.
 * @returns the part, and whether more follow
 */
export async function findTimeChecks({ after }: { after?: string }): Promise<AdminPart<AdminTimeCheck>> {
  const [anchor] = after
    ? await timeChecks(eq(challenge.id, after))
    : [];

  const rows = await timeChecks(waits, anchor?.place).limit(ADMIN_PART_SIZE + 1);

  return {
    rows: rows.slice(0, ADMIN_PART_SIZE).map(({ row }) => row),
    more: rows.length > ADMIN_PART_SIZE,
  };
}

/**
 * Gives a Challenge its Time check (#705), for the time and in the Variant the Admin saw, if it waits with them:
 * Counts writes its counted time, replacing the one it had, with its Units and whether it has a Counter (ADR 0016);
 * Doesn't count removes it. An Admin never changes the Challenge.
 * @param challengeId the Won Challenge whose time is checked
 * @param check what the Admin gave and saw
 * @param check.result Counts or Doesn't count
 * @param check.seconds the time the Admin saw
 * @param check.winConditionId the Variant the Admin saw
 * @returns the check given and what its Variant's counted times make now, or undefined when the Challenge does
 *   not wait with that time in that Variant: changed since the Admin saw it, checked already, or gone
 */
export function giveTimeCheck(challengeId: string, { result, seconds, winConditionId }: { result: TimeCheckResult; seconds: number; winConditionId: string }): Promise<AdminTimeCheckGiven | undefined> {
  return db.transaction(async (tx) => {
    // Locked first, so no write changes the Challenge between the look below and the check
    await tx.select({ id: challenge.id }).from(challenge).where(eq(challenge.id, challengeId)).for("no key update");
    const [waiting] = await tx.select({ count: challenge.count, target: challenge.target })
      .from(challenge)
      .innerJoin(game, eq(game.id, challenge.gameId))
      .innerJoin(winCondition, eq(winCondition.id, challenge.winConditionId))
      .where(and(
        eq(challenge.id, challengeId),
        waits,
        eq(challengeTime, seconds),
        eq(challenge.winConditionId, winConditionId),
      ));
    if (!waiting)
      return undefined;

    const given = { result, seconds, winConditionId };
    await tx.insert(timeCheck)
      .values({ challengeId, ...given })
      .onConflictDoUpdate({ target: timeCheck.challengeId, set: given });
    if (result === "counts") {
      // Its Units as its Counter stands now, and whether it has one (ADR 0016)
      const counted = {
        winConditionId,
        seconds,
        units: unitsOf(waiting),
        counter: waiting.target > 0,
      };
      await tx.insert(countedTime)
        .values({ challengeId, ...counted })
        .onConflictDoUpdate({
          target: countedTime.challengeId,
          set: counted,
        });
    }
    else {
      await tx.delete(countedTime).where(eq(countedTime.challengeId, challengeId));
    }

    const counting = countingTimes();
    const [times] = await tx.select({
      id: winCondition.id,
      ...expectedTimeOf(counting),
    })
      .from(winCondition)
      .leftJoin(counting, eq(counting.winConditionId, winCondition.id))
      .where(eq(winCondition.id, winConditionId));
    return { id: challengeId, result, winCondition: times! };
  });
}
