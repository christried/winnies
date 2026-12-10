import type { SelectPlayer } from "../schema";
import type { Tx } from "./quota";
import { and, asc, eq } from "drizzle-orm";
import { MAX_PLAYERS_PER_WINNIE } from "../../../shared/constants";
import { initials } from "../../../shared/utils/initials";
import { player } from "../schema";

// The one module every write to a Winnie's Players goes through (spec #481), so its rules hold in one place. Each write
// runs in the transaction of `writeToRun`, which has checked the Owner and locked the Winnie's row: two adds at once
// take turns, so the team never grows past its limit and no two Players get one colour. Players count against no Quota.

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
 * @returns the Player with their initials
 */
export function playerView({ id, name, colour, createdAt }: Pick<SelectPlayer, "id" | "name" | "colour" | "createdAt">): PlayerView {
  return { id, name, colour, initials: initials(name), createdAt };
}

/** The order of a team: as the Players were added. */
export const TEAM_ORDER = [asc(player.createdAt), asc(player.id)];

/**
 * A Winnie's team, in the order the Players were added.
 * @param tx the write's transaction
 * @param winnieId the Winnie
 * @returns its Players
 */
export async function teamOf(tx: Tx, winnieId: string): Promise<PlayerView[]> {
  const rows = await tx.select().from(player).where(eq(player.winnieId, winnieId)).orderBy(...TEAM_ORDER);
  return rows.map(playerView);
}

/**
 * The colour of a new Player: the lowest index none of the team has.
 * @param taken the colours of the Players the Winnie has
 * @returns the index, 0 to 11
 */
export function firstFreeColour(taken: readonly number[]): number {
  let colour = 0;
  while (taken.includes(colour))
    colour += 1;
  return colour;
}

/**
 * Adds a Player to a Winnie with the first free colour. A full team refuses with `team-full`.
 * @param tx the write's transaction, with the Winnie's row locked
 * @param winnieId the Winnie
 * @param name the validated name
 * @returns the team after the add
 */
export async function addPlayer(tx: Tx, winnieId: string, name: string): Promise<PlayerView[]> {
  const team = await teamOf(tx, winnieId);
  if (team.length >= MAX_PLAYERS_PER_WINNIE)
    throw apiError("team-full", { limit: MAX_PLAYERS_PER_WINNIE });

  await tx.insert(player).values({ winnieId, name, colour: firstFreeColour(team.map(p => p.colour)) });
  return teamOf(tx, winnieId);
}

/**
 * Renames a Player of a Winnie; their colour and place stay. One not on the Winnie refuses with `player-not-found`.
 * @param tx the write's transaction, with the Winnie's row locked
 * @param winnieId the Winnie the request names
 * @param playerId the Player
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
 * @param playerId the Player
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
