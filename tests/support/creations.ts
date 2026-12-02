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
