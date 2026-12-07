import type { Role } from "../../../shared/constants";
import type { AdminWinnie } from "../../../shared/utils/admin-winnie";
import { desc, eq } from "drizzle-orm";
import { db } from "..";
import { winnieState } from "../../../shared/utils/winnie-state";
import { user, winnie } from "../schema";

// What the admin panel reads (#584). Nothing here checks who asks: every route that calls it is a
// `defineAdminEventHandler`.

/**
 * An Owner's role as the database holds it now, not as a session's cookie cache remembers it.
 * @param userId The Owner.
 * @returns The role, or undefined when the account is gone.
 */
export async function findRole(userId: string): Promise<Role | undefined> {
  const [found] = await db.select({ role: user.role }).from(user).where(eq(user.id, userId));
  return found?.role;
}

/**
 * Lists every Winnie of every Owner, newest first.
 * @returns Each Winnie with its Owner, how many Challenges it has and its Winnie state.
 */
export async function findAllWinnies(): Promise<AdminWinnie[]> {
  const winnies = await db.query.winnie.findMany({
    columns: {
      id: true,
      name: true,
      createdAt: true,
      totalAccumulatedSeconds: true,
      totalRunningSince: true,
    },
    with: {
      owner: {
        columns: { id: true, name: true },
      },
      challenges: {
        columns: { status: true },
      },
    },
    orderBy: [
      desc(winnie.createdAt),
      desc(winnie.id),
    ],
  });

  return winnies.map(({ id, name, createdAt, owner, challenges, ...total }) => ({
    id,
    name,
    createdAt,
    owner,
    challengeCount: challenges.length,
    state: winnieState({ ...total, challenges }),
  }));
}
