import type { db } from "..";
import type { CreationKind } from "../../../shared/constants";
import type { FullWinnieRefusal, QuotaRefusal } from "../../../shared/types/quota";
import { and, asc, count, eq, gt, sql } from "drizzle-orm";
import { MAX_AVATAR_UPLOADS_PER_DAY, MAX_CHALLENGES_PER_DAY, MAX_CHALLENGES_PER_WINNIE, MAX_WINNIES_PER_DAY } from "../../../shared/constants";
import { challenge, creation } from "../schema";

/** The open transaction of a creation. */
export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

const QUOTAS = {
  winnie: {
    limit: MAX_WINNIES_PER_DAY,
    code: "winnie-quota",
  },
  challenge: {
    limit: MAX_CHALLENGES_PER_DAY,
    code: "challenge-quota",
  },
  avatar: {
    limit: MAX_AVATAR_UPLOADS_PER_DAY,
    code: "avatar-quota",
  },
} as const;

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
 * One of an Owner's Quotas at this moment, for a request that asks for some of its creations.
 */
export interface QuotaState {
  limit: number;
  /** Creations left before the Quota refuses. */
  left: number;
  /**
   * When enough counted creations have turned 24 hours old for the asked number to fit (#550): the one that has to
   * age out last for it. For one creation that is the oldest counted one. Null when the asked number fits already, or
   * would not fit even with nothing counted.
   */
  retryAt: Date | null;
}

/**
 * Reads one Quota of an Owner: creations of the last rolling 24 hours, deleted rows included.
 * @param tx The open transaction.
 * @param ownerId The Owner whose creations are counted.
 * @param kind Which Quota: Winnies, Challenges or Avatar uploads.
 * @param asked How many creations of that Quota the request asks for: one, or a Copy's Challenges.
 * @returns The limit, how many creations are left and when the asked number fits.
 */
export async function readQuota(tx: Tx, ownerId: string, kind: CreationKind, asked = 1): Promise<QuotaState> {
  const ofOwner = and(
    eq(creation.ownerId, ownerId),
    eq(creation.kind, kind),
    // Rolling 24 hours: a creation is counted until the moment it turns 24 hours old
    gt(creation.createdAt, sql`now() - interval '24 hours'`),
  );
  const [counted] = await tx
    .select({
      count: count(),
    })
    .from(creation)
    .where(ofOwner);

  const { limit } = QUOTAS[kind];
  const left = Math.max(0, limit - (counted?.count ?? 0));
  // With N asked and L left, the (N − L)-th oldest counted creation is the last that has to age out
  const toAgeOut = asked - left;
  if (toAgeOut <= 0)
    return { limit, left, retryAt: null };

  // None when more are asked than the Quota ever allows
  const [last] = await tx
    .select({ createdAt: creation.createdAt })
    .from(creation)
    .where(ofOwner)
    .orderBy(asc(creation.createdAt))
    .offset(toAgeOut - 1)
    .limit(1);

  return {
    limit,
    left,
    retryAt: last
      ? new Date(last.createdAt.getTime() + 24 * 3_600_000)
      : null,
  };
}

/**
 * Takes creations out of an Owner's Quotas, or refuses all of them: checks the Winnie Quota, the Challenge
 * Quota, then the Avatar upload Quota, and records the creations only when each has room. The rows themselves are the
 * caller's to insert, in the same transaction, so a failed insert takes the record back with it.
 * @param tx The open transaction of the creation.
 * @param ownerId The Owner who creates.
 * @param creations How many Winnies, Challenges and Avatar uploads are about to be created.
 * @param creations.winnies The number of Winnies; none unless given.
 * @param creations.challenges The number of Challenges, across all Winnies; none unless given.
 * @param creations.avatars The number of Avatar uploads (#636); none unless given.
 * @returns Nothing; throws a 429 with a `QuotaRefusal` naming the first Quota that has too few left.
 */
export async function claimQuota(tx: Tx, ownerId: string, creations: { winnies?: number; challenges?: number; avatars?: number }) {
  await lockCreations(tx, ownerId);

  const asked = [
    ["winnie", creations.winnies ?? 0],
    ["challenge", creations.challenges ?? 0],
    ["avatar", creations.avatars ?? 0],
  ] as const;

  for (const [kind, amount] of asked) {
    if (amount === 0)
      continue;

    const quota = await readQuota(tx, ownerId, kind, amount);
    if (quota.left >= amount)
      continue;

    // `apiError` adds the code to `data`
    const values: Omit<QuotaRefusal, "code"> = {
      limit: quota.limit,
      left: quota.left,
      asked: amount,
      retryAt: quota.retryAt?.toISOString() ?? null,
    };

    throw apiError(QUOTAS[kind].code, values);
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
    const values: Omit<FullWinnieRefusal, "code"> = { limit: MAX_CHALLENGES_PER_WINNIE };

    throw apiError("winnie-full", values);
  }

  await claimQuota(tx, ownerId, { challenges: 1 });
}
