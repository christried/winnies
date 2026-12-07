import type { InsertWinnie, SelectChallenge } from "../schema";
import type { Tx } from "./quota";
import { desc, eq } from "drizzle-orm";
import { db } from "..";
import { challenge, winnie } from "../schema";
import { claimQuota, lockCreations } from "./quota";

/**
 * Lists every Winnie owned by a specific user, each with its won and total Challenge counts (the Profile's list, #612).
 * @param ownerId Signed in user.
 * @returns All fitting Winnie rows, newest created first, with `wonCount` and `challengeCount`.
 */
export async function findWinniesByOwner(ownerId: string) {
  const winnies = await db.query.winnie.findMany({
    where: eq(winnie.ownerId, ownerId),
    orderBy: [
      desc(winnie.createdAt),
    ],
    with: {
      challenges: {
        columns: { status: true },
      },
    },
  });
  return winnies.map(({ challenges, ...row }) => ({
    ...row,
    wonCount: challenges.filter(c => c.status === "won").length,
    challengeCount: challenges.length,
  }));
}

/**
 * Looks for one Winnie with its related Challenges.
 * @param winnieId The Winnie in question.
 * @param within The transaction to read in, for a read that belongs to a write; the database itself unless given.
 * @returns The Winnie and its challenges or undefined if none exists with the param ID.
 */
export function findWinnieWithChallenges(winnieId: string, within: Tx | typeof db = db) {
  return within.query.winnie.findFirst({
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
      throw apiError("winnie-not-created");

    return newWinnie;
  });
}

/**
 * The Winnie a Copy is made from, with its Challenges: only their definition is read.
 */
export interface CopySource {
  challenges: Pick<SelectChallenge, "game" | "spec" | "note" | "target" | "pinned" | "position">[];
}

/**
 * Makes a Copy (#177, #488): a new Not started Winnie of the new Owner with each of the source's Challenges'
 * Game, Win Condition, Note, Target, Pinned and position. Counts, Won, timers, pause marks and first completed at
 * start empty, the Share Link is new, and the source is not touched.
 *
 * The source is read in the Copy's own transaction, once the new Owner's other creations are through, so the Copy
 * is the Winnie as it is at that moment: a Challenge added a moment ago comes along, and a Winnie deleted meanwhile
 * is Gone. The Copy is one Winnie and one Challenge per copied Challenge in the new Owner's Quotas, claimed before
 * anything is written; when either is short, or the source is refused, nothing is copied or claimed.
 *
 * Who may copy the source is the caller's to decide: Duplicate reads the Owner's own Winnie, Play this myself! the
 * Winnie behind a Share Link.
 * @param copy What to copy and for whom.
 * @param copy.readSource Reads the Winnie to copy in the Copy's transaction; undefined when it no longer exists. It may throw to refuse the source it read.
 * @param copy.ownerId The new Owner, who owns the Copy and whose Quotas it counts into.
 * @param copy.name The Copy's validated name, or how to make it from the source.
 * @returns The Copy with its Challenges in position order; throws a 404 when the source is Gone and a 429 with a `QuotaRefusal` when a Quota is short.
 */
export function copyWinnie<Source extends CopySource>({ readSource, ownerId, name }: {
  readSource: (tx: Tx) => Promise<Source | undefined>;
  ownerId: string;
  name: string | ((source: Source) => string);
}) {
  return db.transaction(async (tx) => {
    // Before the read: nothing the new Owner creates in another request lies between the source read and the claim
    await lockCreations(tx, ownerId);

    const source = await readSource(tx);

    if (!source)
      throw apiError("winnie-not-found");

    await claimQuota(tx, ownerId, { winnies: 1, challenges: source.challenges.length });

    const [copy] = await tx.insert(winnie)
      .values({
        ownerId,
        name: typeof name === "string"
          ? name
          : name(source),
      })
      .returning();

    if (!copy)
      throw apiError("winnie-not-copied");

    // drizzle rejects an empty `values`
    const challenges = source.challenges.length === 0
      ? []
      : await tx.insert(challenge)
          .values(source.challenges.map(({ game, spec, note, target, pinned, position }) => ({
            winnieId: copy.id,
            game,
            spec,
            note,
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
 * @param tx The Copy's transaction.
 * @returns The Copy's source, or undefined when no Winnie has that Share Link (Gone).
 */
export function findCopySourceBySlug(shareSlug: string, tx: Tx): Promise<CopySource | undefined> {
  return tx.query.winnie.findFirst({
    where: eq(winnie.shareSlug, shareSlug),
    columns: {},
    with: {
      challenges: {
        orderBy: [challenge.position],
        columns: {
          game: true,
          spec: true,
          note: true,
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
    throw apiError("winnie-not-found");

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
 * @returns Only data that is supposed to be publicly accessible: the Winnie, and of its Owner only the language they
 *   chose, null when they never chose (#545)
 */
export async function findWinnieBySlug(shareSlug: string) {
  const found = await db.query.winnie.findFirst({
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
          note: true,
          status: true,
          pinned: true,
          position: true,
          target: true,
          count: true,
          accumulatedSeconds: true,
          runningSince: true,
        },
      },
      owner: {
        columns: { language: true },
      },
    },
  });
  if (!found)
    return undefined;

  const { owner, ...shared } = found;
  return { winnie: shared, ownerLanguage: owner.language };
}
