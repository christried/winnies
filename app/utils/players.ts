// Who plays what, as the Workspace shows it (#683, spec #481): the Players on each Challenge and on the Bench, worked out
// from the Winnie's team and its assignments, and the changes a write makes before the server answers, by the rules
// the server applies (`server/db/queries/players.ts`) under the one-Challenge rule. A Won Challenge shows no chips: the
// server took its Players off with the Won, whichever write it was (the Win toggle, the Counter, an edit of the Target).
// Each prediction replaces the assignments with a new list, so the optimistic write can put the old one back. Explicit
// imports only, so a node test and a story run it.

/** A Player on a Challenge: the Winnie's assignments stand in the order the Players were put on. */
export interface Placement {
  challengeId: string;
  playerId: string;
}

/** A Player as a seat, a chip or a menu shows them. */
export interface ShownPlayer {
  /** The id the server gave them. */
  id: string;
  /** The full name. */
  name: string;
  /** What their chip shows. */
  initials: string;
  /** Their colour index, 0 to 11. */
  colour: number;
  /** Being added: the server has not named them yet, so their menu takes nothing and they don't drag. */
  pending?: boolean;
}

/** An Open Challenge as a Player's Put on… lists it. */
export interface PlayerPlace {
  /** The Challenge's id. */
  id: string;
  /** Its game: the item's label. */
  game: string;
  /** Its Win Condition, the item's second line; empty for none. */
  spec: string;
}

/** Where a Player is put: a Challenge's id, or the Bench. */
export type PlaceTarget = string | "bench";

/** What a Winnie holds of who plays what. */
export interface TeamWinnie<P extends { id: string } = { id: string }> {
  /** The team, in the order the Players were added */
  players: P[];
  challenges: { id: string; status: string }[];
  assignments: Placement[];
}

/**
 * The assignments on Open Challenges: those on a Won one are gone on the server.
 * @param winnie its team, Challenges and assignments
 * @returns them, in their order
 */
function liveAssignments(winnie: TeamWinnie): Placement[] {
  const open = new Set(winnie.challenges.filter(c => c.status !== "won").map(c => c.id));
  return winnie.assignments.filter(a => open.has(a.challengeId));
}

/**
 * The Players on a Challenge, in the order they were put on; none on a Won one.
 * @param winnie its team, Challenges and assignments
 * @param challengeId whose chips they are
 * @returns its Players
 */
export function chipsOn<P extends { id: string }>(winnie: TeamWinnie<P>, challengeId: string): P[] {
  const byId = new Map(winnie.players.map(p => [p.id, p]));
  return liveAssignments(winnie)
    .filter(a => a.challengeId === challengeId)
    .flatMap(a => byId.get(a.playerId) ?? []);
}

/**
 * The Players on the Bench: those on no Open Challenge, in the team's order.
 * @param winnie its team, Challenges and assignments
 * @returns them
 */
export function benchOf<P extends { id: string }>(winnie: TeamWinnie<P>): P[] {
  const playing = new Set(liveAssignments(winnie).map(a => a.playerId));
  return winnie.players.filter(p => !playing.has(p.id));
}

/**
 * Where a Player stands, under the one-Challenge rule.
 * @param winnie its team, Challenges and assignments
 * @param playerId who, by id
 * @returns the Open Challenge they are on, or null for the Bench
 */
export function placeOf(winnie: TeamWinnie, playerId: string): string | null {
  return liveAssignments(winnie).find(a => a.playerId === playerId)?.challengeId ?? null;
}

/**
 * Puts a Player on a Challenge or back on the Bench, as the server will under the one-Challenge rule: they leave the
 * Challenge they were on and stand last on the new one. Put where they already stand, nothing changes.
 * @param winnie the Winnie that is shown
 * @param playerId who, by id
 * @param target the Challenge's id, or `"bench"`
 */
export function predictAssign(winnie: TeamWinnie, playerId: string, target: PlaceTarget): void {
  const standing = winnie.assignments.filter(a => a.playerId === playerId);
  if (target !== "bench" && standing.length === 1 && standing[0]!.challengeId === target)
    return;
  const others = winnie.assignments.filter(a => a.playerId !== playerId);
  winnie.assignments = target === "bench"
    ? others
    : [
        ...others,
        { challengeId: target, playerId },
      ];
}

/**
 * A removed Player leaves every Challenge, as the server's delete takes their assignments with them.
 * @param winnie the Winnie that is shown
 * @param playerId who was removed, by id
 */
export function predictRemovePlayer(winnie: TeamWinnie, playerId: string): void {
  winnie.assignments = winnie.assignments.filter(a => a.playerId !== playerId);
}

/**
 * A Won sends its Challenge's Players back to the Bench; nobody else moves.
 * @param winnie the Winnie that is shown
 * @param challengeId the Challenge that was Won
 */
export function predictWonPlayers(winnie: TeamWinnie, challengeId: string): void {
  if (winnie.assignments.some(a => a.challengeId === challengeId))
    winnie.assignments = winnie.assignments.filter(a => a.challengeId !== challengeId);
}
