import type { InsertChallenge } from "../schema";
import { and, eq, gt, sql } from "drizzle-orm";
import { db } from "..";
import { challenge } from "../schema";
import { completeIfAllWon, winChallengeIn } from "./completion";
import { claimChallengeOn } from "./quota";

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
      throw createError({ statusCode: 500, statusMessage: "The Challenge could not be created." });

    return createdChallenge;
  });
}

/**
 * Edits a Challenge in one write: its game, Win Condition and pin, and its Target with the rule the
 * Counter's target change has. A Target that is the stored one changes nothing, so an edit that sends
 * a Won Challenge's fields back as they are leaves it Won. A win made here is a Won like any other
 * and may complete the Winnie.
 * @param challengeId The Challenge being edited.
 * @param inputValues The validated body; a `target` of null removes the Counter, one left out keeps it.
 * @returns The updated row, with the Winnie's first completed at when the new Target won it, or undefined when no row matched.
 */
export function updateChallenge(
  challengeId: string,
  inputValues: Partial<Pick<InsertChallenge, "game" | "spec">> & { pinned?: boolean; target?: number | null },
) {
  const { target: requestedTarget, ...descriptive } = inputValues;

  return db.transaction(async (tx) => {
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
      return await winChallengeIn(tx, challengeId) ?? updatedChallenge;

    return updatedChallenge;
  });
}

/**
 * What a new Target does to a Challenge: the count never exceeds it, a count that reaches it is Won,
 * and a Won Challenge whose count is below it is Open again.
 * @param target The validated new Target; 0 removes the Counter.
 * @returns The columns to set.
 */
function targetChange(target: number) {
  // The new target is the parameter, never challenge.target
  const next = sql`case when ${target}::int = 0 then ${challenge.count} else least(${challenge.count}, ${target}::int) end`;

  return {
    target,
    count: next,
    status: sql`
      case
        when ${target}::int > 0 and ${next} >= ${target}::int then 'won'
        when ${challenge.status} = 'won' and ${challenge.runningSince} is not null then 'active'
        when ${challenge.status} = 'won' then 'todo'
        else ${challenge.status}
      end
    `,
  };
}

/**
 * Deletes one challenge and reports whether that completed the Winnie.
 * @param challengeId The challenge being deleted.
 * @returns The deleted id, if the Winnie is completed and its first completed at, or undefined when no row matched.
 */
export function deleteChallenge(challengeId: string) {
  return db.transaction(async (tx) => {
    const [deletedChallengeData] = await tx.delete(challenge)
      .where(eq(challenge.id, challengeId))
      .returning({ id: challenge.id, winnieId: challenge.winnieId });

    if (!deletedChallengeData)
      return undefined;

    // deleting the last unwon challenge completes Winnie
    // deleting the last challenge must not
    const completion = await completeIfAllWon(tx, deletedChallengeData.winnieId);

    return { id: deletedChallengeData.id, ...completion };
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
      throw createError({ statusCode: 500, statusMessage: "The Challenge could not be duplicated." });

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
        target: originalChallenge.target,
        position: originalChallenge.position + 1,
        // The rest is left to defaults for a fresh challenge
      })
      .returning();

    if (!duplicatedChallenge)
      throw createError({ statusCode: 500, statusMessage: "The Challenge could not be duplicated." });

    return duplicatedChallenge;
  });
}

/**
 * Applies one counter step. SQL Logic is clankered.
 * @param challengeId The challenge whose counter moved.
 * @param delta Either 1 or -1, matching the delta the client emits.
 * @returns The updated row, or undefined when no row matched.
 */
export async function adjustChallengeCount(challengeId: string, delta: 1 | -1) {
  const clamped = sql`least(greatest(${challenge.count} + ${delta}, 0), ${challenge.target})`;
  // target = 0 means there is no counter, so the count is left alone
  const next = sql`case when ${challenge.target} = 0 then ${challenge.count} else ${clamped} end`;

  const [row] = await db.update(challenge)
    .set({
      count: next,
      status: sql`
        case
          when ${challenge.target} > 0 and ${next} >= ${challenge.target} then 'won'
          when ${challenge.status} = 'won' and ${challenge.runningSince} is not null then 'active'
          when ${challenge.status} = 'won' then 'todo'
          else ${challenge.status}
        end
      `,
    })
    .where(eq(challenge.id, challengeId))
    .returning();

  return row;
}

/**
 * Sets a Challenge's counter to a number.
 * @param challengeId The Challenge whose count is being set.
 * @param count The requested absolute count.
 * @returns The updated row, or undefined when no row matched.
 */
export async function setChallengeCounter(challengeId: string, count: number) {
  const clamped = sql`least(greatest(${count}::int, 0), ${challenge.target})`;
  // target = 0 means there is no counter, so the count is left alone
  const next = sql`case when ${challenge.target} = 0 then ${challenge.count} else ${clamped} end`;

  const [row] = await db.update(challenge)
    .set({
      count: next,
      status: sql`
        case
          when ${challenge.target} > 0 and ${next} >= ${challenge.target} then 'won'
          when ${challenge.status} = 'won' and ${challenge.runningSince} is not null then 'active'
          when ${challenge.status} = 'won' then 'todo'
          else ${challenge.status}
        end
      `,
    })
    .where(eq(challenge.id, challengeId))
    .returning();

  return row;
}

/**
 * Changes a Challenge counter target. Standalone query because this might have implications on other properties of the Challenge.
 * SQL is clankered, really need to revist this stuff.
 * @param challengeId The Challenge being reconfigured.
 * @param target The validated new target; 0 removes the counter entirely.
 * @returns The updated row or undefined.
 */
export async function setChallengeTarget(challengeId: string, target: number) {
  const [row] = await db.update(challenge)
    .set(targetChange(target))
    .where(eq(challenge.id, challengeId))
    .returning();

  return row;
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
