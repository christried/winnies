import type { Role } from "../../../shared/constants";
import type { AdminOwner } from "../../../shared/utils/admin-owner";
import type { AdminListPage, AdminPaging } from "../../../shared/utils/admin-pages";
import type { AdminWinnie, AdminWinnieDetail } from "../../../shared/utils/admin-winnie";
import type { ChallengeEdit } from "./challenge";
import { count, desc, eq } from "drizzle-orm";
import { db } from "..";
import { adminPageWindow } from "../../../shared/utils/admin-pages";
import { adminGameMode } from "../../../shared/utils/admin-winnie";
import { winnieState } from "../../../shared/utils/winnie-state";
import { challenge, user, winnie } from "../schema";
import { deletingChallengesOf } from "./catalog";
import { updateChallengeIn } from "./challenge";
import { unwinChallengeIn, winWhenReached } from "./completion";

// What the admin panel reads and repairs (#584, #585). Nothing here checks who asks: every route that calls it is a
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
 * A page of every Winnie of every Owner, newest first (#832).
 * @param paging the page asked for, and its size
 * @returns Each Winnie of the page with its Owner, how many Challenges it has, its Winnie state and its Game Mode
 *   (spec #698); how many Winnies there are; and the page answered.
 */
export async function findAdminWinnies(paging: AdminPaging): Promise<AdminListPage<AdminWinnie>> {
  const total = await db.$count(winnie);
  const { page, offset } = adminPageWindow(total, paging);
  const winnies = await db.query.winnie.findMany({
    columns: {
      id: true,
      name: true,
      createdAt: true,
      totalAccumulatedSeconds: true,
      totalRunningSince: true,
      givenUpAt: true,
      gameMode: true,
      runNumber: true,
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
    limit: paging.size,
    offset,
  });

  return {
    rows: winnies.map(({ id, name, createdAt, owner, challenges, gameMode, runNumber, ...totalTimer }) => ({
      id,
      name,
      createdAt,
      owner,
      challengeCount: challenges.length,
      state: winnieState({ ...totalTimer, challenges }),
      ...adminGameMode({ gameMode, runNumber }),
    })),
    total,
    page,
  };
}

/**
 * One Winnie as the admin panel opens it (#585), whoever owns it.
 * @param winnieId The Winnie to open, whoever owns it.
 * @returns The Winnie with its Owner, its Winnie state, its Game Mode (spec #698) and its Challenges in the Owner's
 *   order; undefined when there is none.
 */
export async function findAdminWinnie(winnieId: string): Promise<AdminWinnieDetail | undefined> {
  const found = await db.query.winnie.findFirst({
    where: eq(winnie.id, winnieId),
    columns: {
      id: true,
      name: true,
      totalAccumulatedSeconds: true,
      totalRunningSince: true,
      givenUpAt: true,
      gameMode: true,
      runNumber: true,
    },
    with: {
      owner: {
        columns: { id: true, name: true },
      },
      challenges: {
        orderBy: [challenge.position],
        columns: {
          id: true,
          game: true,
          spec: true,
          note: true,
          count: true,
          target: true,
          status: true,
        },
      },
    },
  });
  if (!found)
    return undefined;

  const { id, name, owner, challenges, gameMode, runNumber, ...total } = found;
  return {
    id,
    name,
    owner,
    state: winnieState({ ...total, challenges }),
    ...adminGameMode({ gameMode, runNumber }),
    challenges: challenges.map(({ status, ...shown }) => ({ ...shown, won: status === "won" })),
  };
}

/** What the admin edit of a Challenge sets (#585): the Owner's edit, and Won. */
export type AdminChallengeEdit = Omit<ChallengeEdit, "pinned"> & { won?: boolean };

/**
 * The admin edit of a Challenge (#585), in one transaction: first the fields under the Owner's edit's rules (a Target
 * reached wins), then Won, if it asks for the other one than the Challenge has by then. Winning follows the Owner's
 * Won (the Counter goes to its Target, the last one completes the Winnie); un-winning the Owner's un-win (the Counter
 * goes one below its Target; a Complete Winnie is Paused again, which is read off its Total Timer).
 * @param challengeId The Challenge, whoever owns it.
 * @param edit The validated body.
 * @returns The Challenge as stored after the edit, or undefined when there is none.
 */
export function adminEditChallenge(challengeId: string, edit: AdminChallengeEdit) {
  const { won, ...fields } = edit;

  return db.transaction(async (tx) => {
    const edited = await updateChallengeIn(tx, challengeId, fields);
    if (!edited || won === undefined || won === (edited.status === "won"))
      return edited;

    return won
      ? winWhenReached(tx, challengeId)
      : unwinChallengeIn(tx, challengeId);
  });
}

/**
 * A page of every Owner, the newest first (#586, #832).
 * @param paging the page asked for, and its size
 * @returns Each Owner of the page with their email, the day they joined, how many Winnies they have and their role;
 *   how many Owners there are; and the page answered.
 */
export async function findAdminOwners(paging: AdminPaging): Promise<AdminListPage<AdminOwner>> {
  const total = await db.$count(user);
  const { page, offset } = adminPageWindow(total, paging);
  const rows = await db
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
    .orderBy(desc(user.createdAt), desc(user.id))
    .limit(paging.size)
    .offset(offset);
  return { rows, total, page };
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
 * cascading foreign keys on `user.id`, and their Challenges' Games are named again without them.
 * @param ownerId who goes
 * @returns the deleted Owner's id
 * @throws `account-not-found` when there is no such Owner
 */
export function deleteOwner(ownerId: string): Promise<{ id: string }> {
  return db.transaction(async (tx) => {
    return deletingChallengesOf(tx, { ownerId }, async () => {
      const [deleted] = await tx.delete(user).where(eq(user.id, ownerId)).returning({ id: user.id });
      if (!deleted)
        throw apiError("account-not-found");
      return deleted;
    });
  });
}
