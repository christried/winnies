import type { db } from "..";
import type { CreationKind } from "../../../shared/constants";
import type { FullWinnieRefusal, QuotaRefusal } from "../../../shared/types/quota";
import { and, count, eq, gt, min, sql } from "drizzle-orm";
import { MAX_CHALLENGES_PER_DAY, MAX_CHALLENGES_PER_WINNIE, MAX_WINNIES_PER_DAY } from "../../../shared/constants";
import { challenge, creation } from "../schema";

/** The open transaction of a creation. */
export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

const QUOTAS = {
  winnie: {
    limit: MAX_WINNIES_PER_DAY,
    reason: "winnie-quota",
    message: `You can create ${MAX_WINNIES_PER_DAY} Winnies per day.`,
  },
  challenge: {
    limit: MAX_CHALLENGES_PER_DAY,
    reason: "challenge-quota",
    message: `You can add ${MAX_CHALLENGES_PER_DAY} Challenges per day.`,
  },
} as const;

/**
 * One of an Owner's two Quotas at this moment.
 */
export interface QuotaState {
  limit: number;
  /** Creations left before the Quota refuses. */
  left: number;
  /** When the oldest counted creation turns 24 hours old; null when nothing is counted. */
  retryAt: Date | null;
}

/**
 * Makes an Owner's creations wait for each other until the transaction ends, so two requests cannot
 * both take the last creation of a Quota or the last place on a Winnie. Taking it twice is harmless.
 * @param tx The open transaction of the creation.
 * @param ownerId The Owner who creates.
 */
export async function lockCreations(tx: Tx, ownerId: string) {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${ownerId}::text, 0))`);
}

/**
 * Reads one Quota of an Owner: creations of the last rolling 24 hours, deleted rows included.
 * @param tx The open transaction.
 * @param ownerId The Owner whose creations are counted.
 * @param kind Which Quota: Winnies or Challenges.
 * @returns The limit, how many creations are left and when the oldest counted one turns 24 hours old.
 */
export async function readQuota(tx: Tx, ownerId: string, kind: CreationKind): Promise<QuotaState> {
  const [counted] = await tx
    .select({
      count: count(),
      oldest: min(creation.createdAt),
    })
    .from(creation)
    .where(and(
      eq(creation.ownerId, ownerId),
      eq(creation.kind, kind),
      // Rolling 24 hours: a creation is counted until the moment it turns 24 hours old
      gt(creation.createdAt, sql`now() - interval '24 hours'`),
    ));

  const { limit } = QUOTAS[kind];

  return {
    limit,
    left: Math.max(0, limit - (counted?.count ?? 0)),
    retryAt: counted?.oldest
      ? new Date(counted.oldest.getTime() + 24 * 3_600_000)
      : null,
  };
}

/**
 * Takes creations out of an Owner's Quotas, or refuses all of them: checks the Winnie Quota, then the
 * Challenge Quota, and records the creations only when both have room. The rows themselves are the
 * caller's to insert, in the same transaction, so a failed insert takes the record back with it.
 * @param tx The open transaction of the creation.
 * @param ownerId The Owner who creates.
 * @param creations How many Winnies and how many Challenges are about to be created.
 * @param creations.winnies The number of Winnies; none unless given.
 * @param creations.challenges The number of Challenges, across all Winnies; none unless given.
 * @returns Nothing; throws a 429 with a `QuotaRefusal` naming the first Quota that has too few left.
 */
export async function claimQuota(tx: Tx, ownerId: string, creations: { winnies?: number; challenges?: number }) {
  await lockCreations(tx, ownerId);

  const asked = [
    ["winnie", creations.winnies ?? 0],
    ["challenge", creations.challenges ?? 0],
  ] as const;

  for (const [kind, amount] of asked) {
    if (amount === 0)
      continue;

    const quota = await readQuota(tx, ownerId, kind);
    if (quota.left >= amount)
      continue;

    const { reason, message } = QUOTAS[kind];
    const data: QuotaRefusal = {
      message,
      reason,
      limit: quota.limit,
      left: quota.left,
      asked: amount,
      retryAt: quota.retryAt?.toISOString() ?? null,
    };

    throw createError({ statusCode: 429, statusMessage: message, data });
  }

  const records = asked.flatMap(([kind, amount]) => Array.from({ length: amount }, () => ({ ownerId, kind })));
  // drizzle rejects an empty `values`
  if (records.length > 0)
    await tx.insert(creation).values(records);
}

/**
 * Takes one Challenge on a Winnie out of the Owner's Challenge Quota. A full Winnie is checked first,
 * so its refusal wins over the Quota's.
 * @param tx The open transaction of the creation.
 * @param ownerId The Owner who adds the Challenge.
 * @param winnieId The Winnie the Challenge joins.
 * @returns Nothing; throws a 429 with a `FullWinnieRefusal` or a `QuotaRefusal`.
 */
export async function claimChallengeOn(tx: Tx, ownerId: string, winnieId: string) {
  // Before the count, so two requests cannot both take the Winnie's last place
  await lockCreations(tx, ownerId);

  const [counted] = await tx
    .select({
      count: count(),
    })
    .from(challenge)
    .where(eq(challenge.winnieId, winnieId));

  if ((counted?.count ?? 0) >= MAX_CHALLENGES_PER_WINNIE) {
    const message = `A Winnie can hold ${MAX_CHALLENGES_PER_WINNIE} Challenges.`;
    const data: FullWinnieRefusal = { message, reason: "winnie-full", limit: MAX_CHALLENGES_PER_WINNIE };

    throw createError({ statusCode: 429, statusMessage: message, data });
  }

  await claimQuota(tx, ownerId, { challenges: 1 });
}
