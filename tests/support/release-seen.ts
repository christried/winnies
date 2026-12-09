import type { SignedInOwner } from "./owner";
import { eq } from "drizzle-orm";
import { user } from "../../server/db/schema";
import { createTestDb } from "./db";

let testDb: ReturnType<typeof createTestDb>["db"] | undefined;

/**
 * Sets the newest Release an Owner has seen (What's new, #631), in the account's row. A test's new account has seen the
 * current Release, so no What's new opens; an older version makes it open on the next page load. Call it before the
 * Owner's first request: the session's cookie cache keeps the account as it read it.
 *
 * @param owner the Owner
 * @param version the version they have seen
 */
export async function setReleaseSeen(owner: SignedInOwner, version: string): Promise<void> {
  testDb ??= createTestDb().db;
  await testDb.update(user).set({ releaseSeen: version }).where(eq(user.id, owner.user.id));
}
