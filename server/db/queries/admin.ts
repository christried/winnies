import type { SQL, SQLWrapper } from "drizzle-orm";
import type { GameMode, Role } from "../../../shared/constants";
import type { AdminOwner } from "../../../shared/utils/admin-owner";
import type { AdminListPage, AdminPaging } from "../../../shared/utils/admin-pages";
import type { AdminWinnie, AdminWinnieDetail } from "../../../shared/utils/admin-winnie";
import type { ProfileSort } from "../../../shared/utils/winnie-sorts";
import type { WinnieState } from "../../../shared/utils/winnie-state";
import type { ChallengeEdit } from "./challenge";
import { and, asc, count, desc, eq, exists, inArray, or, sql } from "drizzle-orm";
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
 * Whether a text holds the searched text, whatever the case.
 * @param column the text searched in
 * @param text the search, trimmed and not empty
 * @returns the condition
 */
function holds(column: SQLWrapper, text: string): SQL {
  return sql`strpos(lower(${column}), lower(${text})) > 0`;
}

/**
 * A Winnie's Winnie state in the database's words, read as `winnieState` reads it: Complete when it has Challenges and
 * every one is Won; else Given up while it is given up; else Running while its Total Timer runs, Paused once it has run,
 * Not started before.
 */
const winnieStateSql = sql<WinnieState>`case
  when exists (select 1 from ${challenge} where ${challenge.winnieId} = ${winnie.id})
    and not exists (select 1 from ${challenge} where ${challenge.winnieId} = ${winnie.id} and ${challenge.status} <> 'won')
    then 'complete'
  when ${winnie.givenUpAt} is not null then 'given-up'
  when ${winnie.totalRunningSince} is not null then 'running'
  when ${winnie.totalAccumulatedSeconds} > 0 then 'paused'
  else 'not-started'
end`;

/**
 * The order of one of the Profile's sorts (`sortProfileWinnies`), in the database. Under both Last played sorts a
 * Running Winnie counts as played now: first of all newest first, after the stopped ones oldest first; the never played
 * ones come last, newest created first. The id settles a tie, so the pages never share a Winnie.
 * @param sort one of the four
 * @returns the order, its first key first
 */
function winnieOrder(sort: ProfileSort): SQL[] {
  const neverPlayed = sql`${winnie.lastPlayedAt} is null`;
  const running = sql`${winnie.totalRunningSince} is not null`;
  switch (sort) {
    case "played-newest":
      return [
        sql`case when ${neverPlayed} then 2 when ${running} then 0 else 1 end`,
        sql`${winnie.lastPlayedAt} desc`,
        desc(winnie.createdAt),
        desc(winnie.id),
      ];
    case "played-oldest":
      return [
        sql`case when ${neverPlayed} then 2 when ${running} then 1 else 0 end`,
        sql`${winnie.lastPlayedAt} asc`,
        desc(winnie.createdAt),
        desc(winnie.id),
      ];
    case "created-newest":
      return [
        desc(winnie.createdAt),
        desc(winnie.id),
      ];
    case "created-oldest":
      return [
        asc(winnie.createdAt),
        asc(winnie.id),
      ];
  }
}

/** What the admin panel's list of Winnies shows (#833): its search, filters and sort. */
export interface AdminWinniesView {
  /** A part of a Winnie's name or of its Owner's Display name; empty for every Winnie. */
  text: string;
  /** The Winnie states whose chips are on; none for every one. */
  state: readonly WinnieState[];
  /** The Game Mode listed; none for both. */
  mode?: GameMode;
  /** One of the Profile's sorts. */
  sort: ProfileSort;
}

/**
 * A page of every Winnie of every Owner (#832), searched, filtered and sorted over every page (#833).
 * @param query what the list shows, and the page asked for with its size
 * @param query.text a part of a Winnie's name or of its Owner's Display name; empty for every Winnie
 * @param query.state the Winnie states listed; none for every one
 * @param query.mode the Game Mode listed; none for both
 * @param query.sort one of the Profile's four
 * @returns Each Winnie of the page with its Owner, how many Challenges it has, its Winnie state and its Game Mode
 *   (spec #698); how many Winnies the search and the filters let through; and the page answered.
 */
export async function findAdminWinnies({ text, state, mode, sort, ...paging }: AdminWinniesView & AdminPaging): Promise<AdminListPage<AdminWinnie>> {
  const searched = text.trim();
  const where = and(
    searched === ""
      ? undefined
      : or(
          holds(winnie.name, searched),
          exists(db.select({ id: user.id }).from(user).where(and(eq(user.id, winnie.ownerId), holds(user.name, searched)))),
        ),
    // A subquery of its own: the list's relational read would name the state's Challenge columns as the Winnie's
    state.length === 0
      ? undefined
      : inArray(winnie.id, db.select({ id: winnie.id }).from(winnie).where(inArray(winnieStateSql, [...state]))),
    mode === undefined
      ? undefined
      : eq(winnie.gameMode, mode),
  );
  const total = await db.$count(winnie, where);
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
    where,
    orderBy: winnieOrder(sort),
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
 * A page of every Owner, the newest first (#586, #832), searched over every page (#833).
 * @param query the search, and the page asked for with its size
 * @param query.text a part of an Owner's Display name or email; empty for every Owner
 * @returns Each Owner of the page with their email, the day they joined, how many Winnies they have and their role;
 *   how many Owners the search lets through; and the page answered.
 */
export async function findAdminOwners({ text, ...paging }: { text: string } & AdminPaging): Promise<AdminListPage<AdminOwner>> {
  const searched = text.trim();
  const where = searched === ""
    ? undefined
    : or(holds(user.name, searched), holds(user.email, searched));
  const total = await db.$count(user, where);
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
    .where(where)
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
