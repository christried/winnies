import type { db } from "..";
import type { AssignTarget } from "../../../shared/schemas/player";
import type { SelectPlayer } from "../schema";
import type { Tx } from "./completion";
import { and, asc, eq } from "drizzle-orm";
import { MAX_PLAYERS_PER_WINNIE } from "../../../shared/constants";
import { initials } from "../../../shared/utils/initials";
import { firstFreeColour } from "../../../shared/utils/player-colour";
import { assignment, challenge, player, winner } from "../schema";

// The one module every write to a Winnie's Players goes through (spec #481), so its rules hold in one place. Each write
// runs in the transaction of `writeToRun`, which has checked the Owner and locked the Winnie's row: two adds at once
// take turns, so the team never grows past its limit and no two Players get one colour. Players count against no Quota.
//
// Who plays what (#683): a Player stands on the Bench or on Open Challenges. Under the one-Challenge rule putting them
// on a Challenge takes them off the one they were on. A Won takes every Player off its Challenge after it has recorded
// them as its winners (`winChallengeIn` calls `recordWinners`); an un-win moves nobody and forgets that record
// (`unwinChallengeIn` calls `forgetWinners`). "Several at once" and All (#684) add to `assign`'s rules here.

/** A Player as the API sends them: the name, the colour index (0–11) and the initials their chip shows. */
export interface PlayerView {
  id: string;
  name: string;
  colour: number;
  initials: string;
  createdAt: Date;
}

/**
 * What the API sends of a stored Player.
 * @param row the Player as stored
 * @param row.id their id
 * @param row.name their name
 * @param row.colour their colour index
 * @param row.createdAt when they were added: the team's order
 * @returns the Player with their initials
 */
export function playerView({ id, name, colour, createdAt }: Pick<SelectPlayer, "id" | "name" | "colour" | "createdAt">): PlayerView {
  return {
    id,
    name,
    colour,
    initials: initials(name),
    createdAt,
  };
}

/** The order of a team: as the Players were added. */
export const TEAM_ORDER = [
  asc(player.createdAt),
  asc(player.id),
];

/**
 * A Winnie's team, in the order the Players were added.
 * @param tx the write's transaction
 * @param winnieId whose team it is
 * @returns its Players
 */
export async function teamOf(tx: Tx, winnieId: string): Promise<PlayerView[]> {
  const rows = await tx.select().from(player).where(eq(player.winnieId, winnieId)).orderBy(...TEAM_ORDER);
  return rows.map(playerView);
}

/**
 * Adds a Player to a Winnie with the first free colour. A full team refuses with `team-full`.
 * @param tx the write's transaction, with the Winnie's row locked
 * @param winnieId whose team it is
 * @param name the validated name
 * @returns the team after the add
 */
export async function addPlayer(tx: Tx, winnieId: string, name: string): Promise<PlayerView[]> {
  const team = await teamOf(tx, winnieId);
  if (team.length >= MAX_PLAYERS_PER_WINNIE)
    throw apiError("team-full", { limit: MAX_PLAYERS_PER_WINNIE });

  await tx.insert(player).values({
    winnieId,
    name,
    colour: firstFreeColour(team.map(p => p.colour)),
  });
  return teamOf(tx, winnieId);
}

/**
 * Renames a Player of a Winnie; their colour and place stay. One not on the Winnie refuses with `player-not-found`.
 * @param tx the write's transaction, with the Winnie's row locked
 * @param winnieId the Winnie the request names
 * @param playerId who, by id
 * @param name the validated name
 * @returns the team after the rename
 */
export async function renamePlayer(tx: Tx, winnieId: string, playerId: string, name: string): Promise<PlayerView[]> {
  const [renamed] = await tx.update(player)
    .set({ name })
    .where(and(eq(player.id, playerId), eq(player.winnieId, winnieId)))
    .returning({ id: player.id });
  if (!renamed)
    throw apiError("player-not-found");
  return teamOf(tx, winnieId);
}

/**
 * Removes a Player from a Winnie at once; their colour is free again. One not on the Winnie refuses with
 * `player-not-found`.
 * @param tx the write's transaction, with the Winnie's row locked
 * @param winnieId the Winnie the request names
 * @param playerId who, by id
 * @returns the team after the remove
 */
export async function removePlayer(tx: Tx, winnieId: string, playerId: string): Promise<PlayerView[]> {
  const [removed] = await tx.delete(player)
    .where(and(eq(player.id, playerId), eq(player.winnieId, winnieId)))
    .returning({ id: player.id });
  if (!removed)
    throw apiError("player-not-found");
  return teamOf(tx, winnieId);
}

/** A Player on a Challenge, as the API sends it: a Winnie's assignments come in the order the Players were put on. */
export interface AssignmentView {
  challengeId: string;
  playerId: string;
}

/**
 * Who plays what on a Winnie: every Player on a Challenge, in the order they were put on, so each Challenge's chips stand
 * in that order.
 * @param within the transaction to read in, or the database
 * @param winnieId whose Players they are
 * @returns its assignments
 */
export function assignmentsOf(within: Tx | typeof db, winnieId: string): Promise<AssignmentView[]> {
  return within.select({ challengeId: assignment.challengeId, playerId: assignment.playerId })
    .from(assignment)
    .innerJoin(challenge, eq(assignment.challengeId, challenge.id))
    .where(eq(challenge.winnieId, winnieId))
    .orderBy(asc(assignment.assignedAt), asc(assignment.playerId));
}

/** What an assign asks: who, and where to (a Challenge's id or the Bench). #684 adds All and the mode of "several". */
export interface Assign {
  player: string;
  target: AssignTarget;
}

/**
 * Puts a Player on an Open Challenge of the Winnie, or back on the Bench, under the one-Challenge rule: they leave the
 * Challenge they were on. A Player already standing there stays as they were, their place among the chips too. A Player
 * not on the Winnie refuses with `player-not-found`, a Challenge not on it with `challenge-not-found`, a Won one with
 * `challenge-won`.
 * @param tx the write's transaction, with the Winnie's row locked
 * @param winnieId the Winnie the request names
 * @param ask who goes where
 * @param ask.player the Player's id
 * @param ask.target the Challenge's id, or `"bench"`
 * @returns the Winnie's assignments after the write
 */
export async function assign(tx: Tx, winnieId: string, { player: playerId, target }: Assign): Promise<AssignmentView[]> {
  const [found] = await tx.select({ id: player.id })
    .from(player)
    .where(and(eq(player.id, playerId), eq(player.winnieId, winnieId)));
  if (!found)
    throw apiError("player-not-found");

  const standing = await tx.select({ challengeId: assignment.challengeId })
    .from(assignment)
    .where(eq(assignment.playerId, playerId));

  if (target === "bench") {
    await tx.delete(assignment).where(eq(assignment.playerId, playerId));
    return assignmentsOf(tx, winnieId);
  }

  const [onto] = await tx.select({ status: challenge.status })
    .from(challenge)
    .where(and(eq(challenge.id, target), eq(challenge.winnieId, winnieId)));
  if (!onto)
    throw apiError("challenge-not-found");
  if (onto.status === "won")
    throw apiError("challenge-won");

  if (standing.length === 1 && standing[0]!.challengeId === target)
    return assignmentsOf(tx, winnieId);

  await tx.delete(assignment).where(eq(assignment.playerId, playerId));
  await tx.insert(assignment).values({ challengeId: target, playerId });
  return assignmentsOf(tx, winnieId);
}

/**
 * A Challenge has just been Won (it was not Won before): its Players are recorded as its winners, with their names at
 * this moment, and go back to the Bench. A record of an earlier Won is replaced. Called by `winChallengeIn`, the one
 * place every Won goes through, in the Won's transaction; the rows stay readable once it has committed, for the Won's
 * Discord post (#686).
 * @param tx the Won's transaction
 * @param challengeId the Challenge that was Won
 */
export async function recordWinners(tx: Tx, challengeId: string): Promise<void> {
  await tx.delete(winner).where(eq(winner.challengeId, challengeId));
  const players = await tx.select({ playerId: player.id, name: player.name })
    .from(assignment)
    .innerJoin(player, eq(assignment.playerId, player.id))
    .where(eq(assignment.challengeId, challengeId))
    .orderBy(asc(assignment.assignedAt), asc(assignment.playerId));
  if (players.length)
    await tx.insert(winner).values(players.map(p => ({ challengeId, ...p })));
  await tx.delete(assignment).where(eq(assignment.challengeId, challengeId));
}

/**
 * A Challenge has been un-won: who won it is forgotten, and nobody moves, so an un-win never pulls a Player off the
 * Challenge they play now. Called by `unwinChallengeIn`, in the un-win's transaction.
 * @param tx the un-win's transaction
 * @param challengeId the Challenge that is Open again
 */
export async function forgetWinners(tx: Tx, challengeId: string): Promise<void> {
  await tx.delete(winner).where(eq(winner.challengeId, challengeId));
}
