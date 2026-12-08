import { eq, sql } from "drizzle-orm";
import { winnie } from "../../../server/db/schema";
import { createTestDb } from "../../support/db";

let testDb: ReturnType<typeof createTestDb>["db"] | undefined;

/**
 * Moves time for Still running? (#622): makes a Winnie one whose Total Timer started a while ago and has run alone, with
 * no Challenge Timer running, since a later moment. The server reads the time from Postgres and takes no moment from a
 * client, so a test cannot leave a timer running for half an hour any other way, as `ageCreations` does for the Quota.
 *
 * @param winnieId the Winnie, whose Total Timer stands and whose Challenge Timers stand
 * @param minutes how long ago the Total Timer started, and how long ago it began running alone
 * @param minutes.started minutes since its start
 * @param minutes.alone minutes since it began running alone
 */
export async function leaveRunningAlone(winnieId: string, minutes: { started: number; alone: number }): Promise<void> {
  testDb ??= createTestDb().db;

  await testDb.update(winnie)
    .set({
      totalRunningSince: sql`now() - make_interval(mins => ${minutes.started}::int)`,
      lastPlayedAt: sql`now() - make_interval(mins => ${minutes.started}::int)`,
      totalAloneSince: sql`now() - make_interval(mins => ${minutes.alone}::int)`,
    })
    .where(eq(winnie.id, winnieId));
}
