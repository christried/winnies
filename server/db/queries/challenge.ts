import type { SQL } from "drizzle-orm";
import type { InsertChallenge } from "../schema";
import type { Tx } from "./completion";
import { and, eq, gt, sql } from "drizzle-orm";
import { db } from "..";
import { MAX_COUNT } from "../../../shared/constants";
import { challenge } from "../schema";
import { completeIfAllWon, winChallengeIn, winWhenReached } from "./completion";
import { claimChallengeOn } from "./quota";
import { followAloneSince } from "./timer";

/**
 * Appends a Challenge to the end of a Winnie's Challenge list and takes it out of the Owner's Challenge Quota.
 * @param ownerId The Winnie's Owner, whose Quota it counts into.
 * @param winnieId The Winnie it belongs to.
 * @param inputValues The validated body.
 * @returns The created Challenge-row; throws a 429 when the Winnie is full or the Quota is used up.
 */
export function createChallenge(ownerId: string, winnieId: string, inputValues: InsertChallenge) {
  return db.transaction(async (tx) => {
    await claimChallengeOn(tx, ownerId, winnieId);

    const [createdChallenge] = await tx.insert(challenge)
      .values(
        { ...inputValues, winnieId, position:
          sql`(select coalesce(max(${challenge.position}), -1) + 1 from ${challenge} where ${challenge.winnieId} = ${winnieId})` },
      )
      .returning();

    if (!createdChallenge)
      throw apiError("challenge-not-created");

    return createdChallenge;
  });
}

/**
 * Edits a Challenge in one write: its game, Win Condition, Note and pin, and its Target with the rule the
 * Counter's target change has. A Target that is the stored one changes nothing, so an edit that sends
 * a Won Challenge's fields back as they are leaves it Won. A win made here is a Won like any other
 * and may complete the Winnie.
 * @param challengeId The Challenge being edited.
 * @param inputValues The validated body; a `target` of null removes the Counter, one left out keeps it.
 * @returns The updated row, with the Winnie's first completed at when the new Target won it, or undefined when no row matched.
 */
export function updateChallenge(challengeId: string, inputValues: ChallengeEdit) {
  return db.transaction(tx => updateChallengeIn(tx, challengeId, inputValues));
}

/** What an edit of a Challenge sets: its game, Win Condition, Note and pin, and its Target (null removes the Counter). */
export type ChallengeEdit = Partial<Pick<InsertChallenge, "game" | "spec" | "note">> & { pinned?: boolean; target?: number | null };

/**
 * `updateChallenge` inside a write that is already open: the admin edit (#585) sets Won in the same transaction.
 * @param tx The open transaction.
 * @param challengeId The Challenge being edited.
 * @param inputValues The validated body; a `target` of null removes the Counter, one left out keeps it.
 * @returns The updated row, with the Winnie's first completed at when the new Target won it, or undefined when no row matched.
 */
export async function updateChallengeIn(tx: Tx, challengeId: string, inputValues: ChallengeEdit) {
  const { target: requestedTarget, ...descriptive } = inputValues;

  // Locked, so the Target is compared with the one this write replaces
  const [stored] = await tx.select().from(challenge).where(eq(challenge.id, challengeId)).for("update");
  if (!stored)
    return undefined;

  const target = requestedTarget === undefined
    ? stored.target
    : requestedTarget ?? 0;
  const targetChanges = target !== stored.target;

  // Nothing but the Target it already has: there is nothing to set, and drizzle refuses an empty SET
  if (!targetChanges && Object.keys(descriptive).length === 0)
    return stored;

  const [updatedChallenge] = await tx.update(challenge)
    .set({
      ...descriptive,
      ...(targetChanges
        ? targetChange(target)
        : {}),
    })
    .where(eq(challenge.id, challengeId))
    .returning();

  // Reaching the new Target wins the Challenge (and maybe the Winnie), in this same write
  if (targetChanges && updatedChallenge?.status === "won")
    return await winChallengeIn(tx, challengeId, stored.status === "won") ?? updatedChallenge;

  return updatedChallenge;
}

/**
 * What a new Target does to a Challenge: its count stays as it is, also over the new Target (#621), a count at or
 * over it is Won, and a Won Challenge whose count is below it is Open again.
 * @param target The validated new Target; 0 removes the Counter.
 * @returns The columns to set.
 */
function targetChange(target: number) {
  // The new target is the parameter, never challenge.target
  return {
    target,
    status: statusAt(sql`${challenge.count}`, sql`${target}::int`),
  };
}

/**
 * A Challenge's status at a next count under a Target: Won when the count is at or over a Target, Open again when a
 * Won Challenge's count is below it, otherwise as it is.
 * @param next The next count.
 * @param target The Target the count is read against; 0 means no Counter.
 * @returns The status to set.
 */
function statusAt(next: SQL, target: SQL) {
  return sql`
    case
      when ${target} > 0 and ${next} >= ${target} then 'won'
      when ${challenge.status} = 'won' and ${challenge.runningSince} is not null then 'active'
      when ${challenge.status} = 'won' then 'todo'
      else ${challenge.status}
    end
  `;
}

/**
 * Deletes one challenge and reports whether that completed the Winnie.
 * @param challengeId The challenge being deleted.
 * @returns The deleted id, its Winnie's, if the Winnie is completed and its first completed at, or undefined when no row
 * matched.
 */
export function deleteChallenge(challengeId: string) {
  return db.transaction(async (tx) => {
    const [deletedChallengeData] = await tx.delete(challenge)
      .where(eq(challenge.id, challengeId))
      .returning({ id: challenge.id, winnieId: challenge.winnieId, status: challenge.status });

    if (!deletedChallengeData)
      return undefined;

    // deleting the last unwon challenge completes Winnie
    // deleting the last challenge must not
    // Only deleting an Open Challenge can leave the Winnie Complete
    const completion = await completeIfAllWon(tx, deletedChallengeData.winnieId, deletedChallengeData.status !== "won");
    // The deleted Challenge's timer may have been the last one running (#622)
    await followAloneSince(tx, deletedChallengeData.winnieId);

    return { id: deletedChallengeData.id, winnieId: deletedChallengeData.winnieId, ...completion };
  });
}

/**
 * Copies a Challenge's definition and drops the copy directly below the original. The copy is a creation:
 * it counts into the Owner's Challenge Quota.
 * @param ownerId The Challenge's Owner, whose Quota the copy counts into.
 * @param challengeId The Challenge being duplicated.
 * @returns The new Challenge row; throws a 429 when the Winnie is full or the Quota is used up.
 */
export function duplicateChallenge(ownerId: string, challengeId: string) {
  return db.transaction(async (tx) => {
    const originalChallenge = await tx.query.challenge.findFirst({
      where: eq(challenge.id, challengeId),
    });

    if (!originalChallenge)
      throw apiError("challenge-not-duplicated");

    // The copy joins the original's Winnie, so that Winnie's limit applies, as it does to adding
    await claimChallengeOn(tx, ownerId, originalChallenge.winnieId);

    // Make room
    await tx.update(challenge)
      .set({ position: sql`${challenge.position} + 1` })
      .where(and(
        eq(challenge.winnieId, originalChallenge.winnieId),
        gt(challenge.position, originalChallenge.position),
      ));

    const [duplicatedChallenge] = await tx.insert(challenge)
      .values({
        winnieId: originalChallenge.winnieId,
        game: originalChallenge.game,
        spec: originalChallenge.spec,
        note: originalChallenge.note,
        target: originalChallenge.target,
        position: originalChallenge.position + 1,
        // The rest is left to defaults for a fresh challenge
      })
      .returning();

    if (!duplicatedChallenge)
      throw apiError("challenge-not-duplicated");

    return duplicatedChallenge;
  });
}

/**
 * Applies one counter step, between 0 and 9999: a count goes on past its Target (#621). SQL Logic is clankered.
 * @param challengeId The challenge whose counter moved.
 * @param delta Either 1 or -1, matching the delta the client emits.
 * @returns The updated row, a Won one with the Winnie's first completed at, or undefined when no row matched.
 */
export function adjustChallengeCount(challengeId: string, delta: 1 | -1) {
  return writeCount(challengeId, sql`least(greatest(${challenge.count} + ${delta}, 0), ${MAX_COUNT}::int)`);
}

/**
 * Sets a Challenge's counter to a number, between 0 and 9999.
 * @param challengeId The Challenge whose count is being set.
 * @param count The requested absolute count.
 * @returns The updated row, a Won one with the Winnie's first completed at, or undefined when no row matched.
 */
export function setChallengeCounter(challengeId: string, count: number) {
  return writeCount(challengeId, sql`least(greatest(${count}::int, 0), ${MAX_COUNT}::int)`);
}

/**
 * Writes a Challenge's next count under its Target: a count that reaches the Target wins the Challenge, in the
 * same transaction, a Won Challenge stays Won while its count is at or over it, and one whose count drops below it is
 * Open again.
 * @param challengeId The Challenge whose count moves.
 * @param clamped The next count, already kept between 0 and 9999.
 * @returns The updated row, a Won one with the Winnie's first completed at, or undefined when no row matched.
 */
function writeCount(challengeId: string, clamped: SQL) {
  // target = 0 means there is no counter, so the count is left alone
  const next = sql`case when ${challenge.target} = 0 then ${challenge.count} else ${clamped} end`;

  return db.transaction(tx => winWhenReached(tx, challengeId, async () => {
    const [row] = await tx.update(challenge)
      .set({
        count: next,
        status: statusAt(next, sql`${challenge.target}`),
      })
      .where(eq(challenge.id, challengeId))
      .returning();

    return row;
  }));
}

/**
 * Changes a Challenge counter target. Standalone query because this might have implications on other properties of the Challenge.
 * SQL is clankered, really need to revist this stuff.
 * @param challengeId The Challenge being reconfigured.
 * @param target The validated new target; 0 removes the counter entirely.
 * @returns The updated row or undefined.
 */
export function setChallengeTarget(challengeId: string, target: number) {
  return db.transaction(tx => winWhenReached(tx, challengeId, async () => {
    const [row] = await tx.update(challenge)
      .set(targetChange(target))
      .where(eq(challenge.id, challengeId))
      .returning();

    return row;
  }));
}

/**
 * Reads which Winnie a challenge belongs to.
 * @param challengeId The challenge in question.
 * @returns The parent Winnie's id, or undefined when the challenge does not exist.
 */
export async function findChallengeWinnieId(challengeId: string) {
  const [row] = await db
    .select({ winnieId: challenge.winnieId })
    .from(challenge)
    .where(eq(challenge.id, challengeId))
    .limit(1);

  return row?.winnieId;
}
