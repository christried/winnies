import type { InsertWinnie, SelectChallenge } from "../schema";
import { desc, eq } from "drizzle-orm";
import { db } from "..";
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
 * The Winnie a Copy is made from, with its Challenges: only their definition is read.
 */
export interface CopySource {
  challenges: Pick<SelectChallenge, "game" | "spec" | "target" | "pinned" | "position">[];
}

/**
 * Makes a Copy (#177, #488): a new Not started Winnie of the new Owner with each of the source's Challenges'
 * Game, Win Condition, Target, Pinned and position. Counts, Won, timers, pause marks and first completed at
 * start empty, the Share Link is new, and the source is not touched. The Copy is one Winnie and one Challenge
 * per copied Challenge in the new Owner's Quotas, claimed before anything is written; when either is short,
 * nothing is copied. Who may copy the source is the caller's to decide: Duplicate passes the Owner's own
 * Winnie, Play this myself! the Winnie behind a Share Link.
 * @param copy What to copy and for whom.
 * @param copy.source The Winnie to copy, with its Challenges.
 * @param copy.ownerId The new Owner, who owns the Copy and whose Quotas it counts into.
 * @param copy.name The Copy's validated name.
 * @returns The Copy with its Challenges in position order; throws a 429 with a `QuotaRefusal` when a Quota is short.
 */
export function copyWinnie({ source, ownerId, name }: { source: CopySource; ownerId: string; name: string }) {
  return db.transaction(async (tx) => {
    await claimQuota(tx, ownerId, { winnies: 1, challenges: source.challenges.length });

    const [copy] = await tx.insert(winnie)
      .values({ ownerId, name })
      .returning();

    if (!copy)
      throw createError({ statusCode: 500, statusMessage: "The Winnie could not be copied." });

    // drizzle rejects an empty `values`
    const challenges = source.challenges.length === 0
      ? []
      : await tx.insert(challenge)
          .values(source.challenges.map(({ game, spec, target, pinned, position }) => ({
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
 * Reads the Winnie behind a Share Link as the source of a Copy (#489): only its Challenges' definitions, in position
 * order. Nothing of the Owner, the Winnie's id or its play is read, so nothing of them can reach a Viewer.
 * @param shareSlug The slug taken from the Share Link.
 * @returns The Copy's source, or undefined when no Winnie has that Share Link (Gone).
 */
export function findCopySourceBySlug(shareSlug: string): Promise<CopySource | undefined> {
  return db.query.winnie.findFirst({
    where: eq(winnie.shareSlug, shareSlug),
    columns: {},
    with: {
      challenges: {
        orderBy: [challenge.position],
        columns: {
          game: true,
          spec: true,
          target: true,
          pinned: true,
          position: true,
        },
      },
    },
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
