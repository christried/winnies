import type { CreationKind } from "../../shared/constants";
import type { SignedInOwner } from "./owner";
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { creation } from "../../server/db/schema";
import { createTestDb } from "./db";

let testDb: ReturnType<typeof createTestDb>["db"] | undefined;

/**
 * Moves time for the Quota: makes an Owner's oldest creations of one kind older, in the record of
 * creations itself. The server reads the time from Postgres, so a test cannot move its clock; the
 * record is what the Quota counts, and nothing else reads it.
 *
 * @param owner the Owner whose creations age
 * @param kind which Quota's creations
 * @param hours how much older they get
 * @param oldest how many of the oldest ones; all of them unless given
 */
export async function ageCreations(owner: SignedInOwner, kind: CreationKind, hours: number, oldest?: number): Promise<void> {
  testDb ??= createTestDb().db;

  const ofOwner = and(eq(creation.ownerId, owner.user.id), eq(creation.kind, kind));
  const picked = testDb.select({ id: creation.id }).from(creation).where(ofOwner).orderBy(asc(creation.createdAt)).limit(oldest ?? 2_147_483_647);

  await testDb.update(creation)
    .set({ createdAt: sql`${creation.createdAt} - make_interval(hours => ${hours}::int)` })
    .where(inArray(creation.id, picked));
}

/**
 * Makes an Owner's next creation wait, as a creation of theirs in another request would: holds the lock every
 * creation of that Owner takes first, until the returned function is called. With it a test decides what happens to
 * a Winnie between a request's arrival and the moment it creates.
 *
 * @param owner the Owner whose creations wait
 * @returns `waiting` resolves once a request of that Owner waits for the lock; `release` lets it go on
 */
export async function holdCreations(owner: SignedInOwner): Promise<{ waiting: () => Promise<void>; release: () => Promise<void> }> {
  testDb ??= createTestDb().db;
  const db = testDb;
  const holder = await db.$client.connect();
  await holder.query("begin");
  await holder.query("select pg_advisory_xact_lock(hashtextextended($1::text, 0))", [owner.user.id]);

  return {
    async waiting() {
      for (let tries = 0; tries < 200; tries++) {
        const { rows } = await db.execute(sql`
          select 1 from pg_locks
          where locktype = 'advisory' and not granted
            and ((classid::bigint << 32) | objid::bigint) = hashtextextended(${owner.user.id}::text, 0)
        `);
        if (rows.length > 0)
          return;
        await new Promise(resolve => setTimeout(resolve, 25));
      }
      throw new Error("No request waited for the Owner's creations.");
    },
    async release() {
      await holder.query("commit");
      holder.release();
    },
  };
}

/**
 * Records creations of an Owner's as made just now, as if they had made them in other requests: fills a Quota without
 * a request per creation.
 *
 * @param owner the Owner whose creations they are
 * @param kind which Quota's creations
 * @param amount how many
 */
export async function recordCreations(owner: SignedInOwner, kind: CreationKind, amount: number): Promise<void> {
  testDb ??= createTestDb().db;
  await testDb.insert(creation).values(Array.from({ length: amount }, () => ({ ownerId: owner.user.id, kind })));
}
