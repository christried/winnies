import type { Role } from "../../../shared/constants";
import type { AdminOwner } from "../../../shared/utils/admin-owner";
import type { AdminWinnie } from "../../../shared/utils/admin-winnie";
import { count, desc, eq } from "drizzle-orm";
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

/**
 * Lists every Owner, the newest first (#586).
 * @returns Each Owner with their email, the day they joined, how many Winnies they have and their role.
 */
export async function findAllOwners(): Promise<AdminOwner[]> {
  return db
    .select({
      id: user.id,
      name: user.name,
      email: user.email,
      createdAt: user.createdAt,
      winnieCount: count(winnie.id),
      role: user.role,
    })
    .from(user)
    .leftJoin(winnie, eq(winnie.ownerId, user.id))
    .groupBy(user.id)
    .orderBy(desc(user.createdAt), desc(user.id));
}

/**
 * Gives an Owner a role (#586).
 * @param ownerId whose role it is
 * @param role the role they get
 * @returns the Owner's id and new role
 * @throws `account-not-found` when there is no such Owner
 */
export async function setOwnerRole(ownerId: string, role: Role): Promise<{ id: string; role: Role }> {
  const [updated] = await db.update(user).set({ role }).where(eq(user.id, ownerId)).returning({ id: user.id, role: user.role });
  if (!updated)
    throw apiError("account-not-found");
  return updated;
}

/**
 * Deletes an Owner (#586). Their Winnies, Challenges, sessions, sign-in accounts and creations go with them, by the
 * cascading foreign keys on `user.id`.
 * @param ownerId who goes
 * @returns the deleted Owner's id
 * @throws `account-not-found` when there is no such Owner
 */
export async function deleteOwner(ownerId: string): Promise<{ id: string }> {
  const [deleted] = await db.delete(user).where(eq(user.id, ownerId)).returning({ id: user.id });
  if (!deleted)
    throw apiError("account-not-found");
  return deleted;
}
