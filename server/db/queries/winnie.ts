import type { InsertWinnie } from "../schema";
import { desc, eq } from "drizzle-orm";
import { db } from "..";
import { winnieCopyName } from "../../../shared/utils/winnie-copy-name";
import { challenge, winnie } from "../schema";
import { claimQuota } from "./quota";

/**
 * Lists every Winnie owned by a specific user.
 * @param ownerId Signed in user.
 * @returns All fitting Winnie rows.
 */
export function findWinniesByOwner(ownerId: string) {
  return db.query.winnie.findMany({
    where: eq(winnie.ownerId, ownerId),
    orderBy: [
      desc(winnie.createdAt),
    ],
  });
}

/**
 * Looks for one Winnie with its related Challenges.
 * @param winnieId The Winnie in question.
 * @returns The Winnie and its challenges or undefined if none exists with the param ID.
 */
export function findWinnieWithChallenges(winnieId: string) {
  return db.query.winnie.findFirst({
    where: eq(winnie.id, winnieId),
    with: {
      challenges: {
        orderBy: [challenge.position],
      },
    },
  });
}

/**
 * Creates a Winnie in the DB and takes it out of the Owner's Winnie Quota.
 * @param inputValues Validated information necessary for the new Winnie + owner inferred from the session.
 * @returns The created row including all of the db-generated data such as the ID; throws a 429 when the Quota is used up.
 */
export function createWinnie(
  inputValues: InsertWinnie & { ownerId: string },
) {
  return db.transaction(async (tx) => {
    await claimQuota(tx, inputValues.ownerId, { winnies: 1 });

    const [newWinnie] = await tx.insert(winnie).values(inputValues).returning();

    if (!newWinnie)
      throw createError({ statusCode: 500, statusMessage: "The Winnie could not be created." });

    return newWinnie;
  });
}

/**
 * Copies a Winnie's definition into a new Not started Winnie of the same Owner (#177): each Challenge's Game,
 * Win Condition, Target, Pinned and position. Counts, Won, timers, pause marks and first completed at start
 * empty, the Share Link is new, and the original is not touched. The copy is one Winnie and one Challenge per
 * copied Challenge in the Owner's Quotas; when either is short, nothing is copied.
 * @param ownerId The Winnie's Owner, who owns the copy and whose Quotas it counts into.
 * @param winnieId The Winnie being duplicated.
 * @returns The copy with its Challenges in position order; throws a 429 with a `QuotaRefusal` when a Quota is short.
 */
export function duplicateWinnie(ownerId: string, winnieId: string) {
  return db.transaction(async (tx) => {
    const original = await tx.query.winnie.findFirst({
      where: eq(winnie.id, winnieId),
      with: {
        challenges: {
          orderBy: [challenge.position],
        },
      },
    });

    if (!original)
      throw createError({ statusCode: 404, statusMessage: "That Winnie no longer exists." });

    await claimQuota(tx, ownerId, { winnies: 1, challenges: original.challenges.length });

    const [copy] = await tx.insert(winnie)
      .values({
        ownerId,
        name: winnieCopyName(original.name),
      })
      .returning();

    if (!copy)
      throw createError({ statusCode: 500, statusMessage: "The Winnie could not be duplicated." });

    // drizzle rejects an empty `values`
    const challenges = original.challenges.length === 0
      ? []
      : await tx.insert(challenge)
          .values(original.challenges.map(({ game, spec, target, pinned, position }) => ({
            winnieId: copy.id,
            game,
            spec,
            target,
            pinned,
            position,
            // The rest is left to defaults for a fresh Challenge
          })))
          .returning();

    return {
      ...copy,
      challenges: challenges.sort((a, b) => a.position - b.position),
    };
  });
}

/**
 * Renames a Winnie in the DB.
 * @param winnieId The Winnie being renamed.
 * @param name The validated new name.
 * @returns The updated row as a whole including all of the db-generated data even though that did not change or undefined.
 */
export async function renameWinnie(winnieId: string, name: string) {
  const [renamedWinnie] = await db
    .update(winnie)
    .set({ name })
    .where(eq(winnie.id, winnieId))
    .returning();

  // Edge case: another tab deleted the winnie midway
  if (!renamedWinnie)
    throw createError({ statusCode: 404, statusMessage: "That Winnie no longer exists." });

  return renamedWinnie;
}

/**
 * Deletes a Winnie; its challenges follow through the cascade set in schema configuration.
 * @param winnieId The Winnie being deleted.
 * @returns The deleted row, or undefined when no row matched.
 */
export async function deleteWinnie(winnieId: string) {
  const [deletedWinnie] = await db
    .delete(winnie)
    .where(eq(winnie.id, winnieId))
    .returning({ id: winnie.id });

  return deletedWinnie;
}

/**
 * Reads a Winnie by share slug (Public Route)
 * @param shareSlug The slug taken from the share link.
 * @returns Only data that is supposed to be publicly accessible
 */
export function findWinnieBySlug(shareSlug: string) {
  return db.query.winnie.findFirst({
    where: eq(winnie.shareSlug, shareSlug),
    // Allow list for columns
    columns: {
      name: true,
      totalAccumulatedSeconds: true,
      totalRunningSince: true,
      firstCompletedAt: true,
      createdAt: true,
    },
    with: {
      challenges: {
        orderBy: [challenge.position],
        columns: {
          id: true,
          game: true,
          spec: true,
          status: true,
          pinned: true,
          position: true,
          target: true,
          count: true,
          accumulatedSeconds: true,
          runningSince: true,
        },
      },
    },
  });
}
