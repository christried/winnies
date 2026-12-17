import type { db } from "..";
import type { AssignBody } from "../../../shared/schemas/player";
import type { SelectPlayer, WinnerView } from "../schema";
import type { Tx } from "./completion";
import { and, asc, eq, inArray, ne } from "drizzle-orm";
import { MAX_PLAYERS_PER_WINNIE } from "../../../shared/constants";
import { initials } from "../../../shared/utils/initials";
import { firstFreeColour } from "../../../shared/utils/player-colour";
import { winnersBack } from "../../../shared/utils/winners-back";
import { assignment, challenge, player, winner, winnie } from "../schema";

// The one module every write to a Winnie's Players goes through (spec #481), so its rules hold in one place. Each write
// runs in the transaction of `writeToRun`, which has checked the Owner and locked the Winnie's row: two adds at once
// take turns, so the team never grows past its limit and no two Players get one colour. Players count against no Quota.
//
// Who plays what (#683): a Player stands on the Bench or on Open Challenges. Under the one-Challenge rule putting them
// on a Challenge takes them off the one they were on. A Won takes every Player off its Challenge after it has recorded
// them as its winners (`winChallengeIn` calls `recordWinners`); an un-win, also by the Counter or a Target over the count,
// puts them, or its All, back where the Winnie's rules let them and forgets that record (#856: `winnersBackOnUnwin`
// calls `putWinnersBack`, then `forgetWinners`). A Reset forgets it and puts nobody back.
//
// "Several at once" (#684): while the Winnie allows it, an add keeps a Player where they were, so they can stand on
// several Challenges; a move (a chip dragged from row to row) takes them off the one it leaves. Switching it off moves
// nobody. All (#684): a Challenge's mark that the whole team plays it. With "several at once" it goes on any number of
// Open Challenges; under the one-Challenge rule it is every Player on its Challenge (#798), so it takes every Player off
// every other Challenge and All off every other one, and a single Player put on a Challenge takes All off wherever it
// is. All and single Players exclude each other on a Challenge, a Winnie without Players takes no All, and a Won ends
// All after it has recorded every Player as a winner.
//
// The Winners (spec #791, #799): the reads carry each Won Challenge's record of winners (`winnersOf`) while the Winnie
// has Players on, so a Won Challenge shows who won it.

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

/**
 * The Winners of a Winnie's Won Challenges (spec #791, #799), as its record of winners keeps them: the Challenges in the
 * list's order, each one's Winners in its record's order (the chips' order at the Won, or the team's for All). A rename
 * changes none of them, a removed Player's stays without the Player; an un-win and a Reset have deleted theirs.
 * @param within the transaction to read in, or the database
 * @param winnieId whose Challenges they are
 * @returns its Winners
 */
export async function winnersOf(within: Tx | typeof db, winnieId: string): Promise<WinnerView[]> {
  const rows = await within.select({
    challengeId: winner.challengeId,
    playerId: winner.playerId,
    name: winner.name,
    all: winner.viaAll,
  })
    .from(winner)
    .innerJoin(challenge, eq(winner.challengeId, challenge.id))
    .where(and(eq(challenge.winnieId, winnieId), eq(challenge.status, "won")))
    .orderBy(asc(challenge.position), asc(winner.position), asc(winner.id));
  return rows.map(row => ({
    ...row,
    initials: initials(row.name),
  }));
}

/** Who plays what on a Winnie, as an assign answers it: its assignments, and the Challenges that have All (#684). */
export interface TeamPlaces {
  assignments: AssignmentView[];
  /** The ids of its Challenges marked All, in the list's order */
  all: string[];
}

/**
 * Who plays what on a Winnie after a write.
 * @param tx the write's transaction
 * @param winnieId whose Players they are
 * @returns its assignments and the Challenges that have All
 */
async function placesOf(tx: Tx, winnieId: string): Promise<TeamPlaces> {
  const all = await tx.select({ id: challenge.id })
    .from(challenge)
    .where(and(eq(challenge.winnieId, winnieId), eq(challenge.allPlayers, true)))
    .orderBy(asc(challenge.position));
  return {
    assignments: await assignmentsOf(tx, winnieId),
    all: all.map(c => c.id),
  };
}

/**
 * Puts a Player or All on an Open Challenge of the Winnie, takes them off one, or puts them back on the Bench
 * (`AssignBody`). A Player not on the Winnie refuses with `player-not-found`, a Challenge not on it with
 * `challenge-not-found`, a Won one with `challenge-won`.
 * @param tx the write's transaction, with the Winnie's row locked
 * @param winnieId the Winnie the request names
 * @param ask who goes where, and how
 * @returns who plays what on the Winnie after the write
 */
export async function assign(tx: Tx, winnieId: string, ask: AssignBody): Promise<TeamPlaces> {
  if (ask.player === "all")
    await assignAll(tx, winnieId, ask);
  else
    await assignPlayer(tx, winnieId, ask.player, ask);
  return placesOf(tx, winnieId);
}

/**
 * Puts a Player on a Challenge, takes them off one, or puts them back on the Bench. Under the one-Challenge rule an add
 * or a move takes them off every other Challenge; with "several at once" (#684) an add keeps them where they were, and
 * a move takes them off the one it leaves alone. A remove takes them off the target alone, and the Bench off every
 * Challenge: a Player on none is on the Bench. A Player put on a Challenge with All ends All there. One already standing
 * where they are put stays as they were, their place among the chips too.
 * @param tx the write's transaction
 * @param winnieId the Winnie the request names
 * @param playerId who, by id
 * @param ask where to, and how
 */
async function assignPlayer(tx: Tx, winnieId: string, playerId: string, ask: AssignBody): Promise<void> {
  const { target } = ask;
  const [found] = await tx.select({ id: player.id })
    .from(player)
    .where(and(eq(player.id, playerId), eq(player.winnieId, winnieId)));
  if (!found)
    throw apiError("player-not-found");

  if (target === "bench") {
    await tx.delete(assignment).where(eq(assignment.playerId, playerId));
    return;
  }

  await openChallenge(tx, winnieId, target);

  if (ask.mode === "remove") {
    await tx.delete(assignment).where(and(eq(assignment.playerId, playerId), eq(assignment.challengeId, target)));
    return;
  }

  const severalAtOnce = await severalAtOnceOn(tx, winnieId);
  // What they leave: every other Challenge under the one-Challenge rule, the one a move leaves with "several at once"
  const leaves = severalAtOnce
    ? ask.mode === "move" && ask.from !== target
      ? eq(assignment.challengeId, ask.from!)
      : undefined
    : ne(assignment.challengeId, target);
  if (leaves)
    await tx.delete(assignment).where(and(eq(assignment.playerId, playerId), leaves));
  await tx.insert(assignment).values({ challengeId: target, playerId }).onConflictDoNothing();
  // All and single Players exclude each other: a single Player ends All there, and under the one-Challenge rule All
  // everywhere, as All stood for them too (#798)
  const ended = severalAtOnce
    ? eq(challenge.id, target)
    : eq(challenge.winnieId, winnieId);
  await tx.update(challenge).set({ allPlayers: false }).where(and(ended, eq(challenge.allPlayers, true)));
}

/**
 * Puts All on a Challenge, takes it off one, or off every Challenge (the Bench). Under the one-Challenge rule All is
 * every Player on its Challenge (#798): it takes every Player off every Challenge and All off every other one. With
 * "several at once" it goes on any number of Open Challenges and moves nobody off the Bench or another Challenge; the
 * Challenge's own single Players leave it, so those on no other Challenge are on the Bench, and a move takes it off the
 * Challenge it leaves. A Winnie without Players refuses it with `no-players`; taking it off never is.
 * @param tx the write's transaction
 * @param winnieId the Winnie the request names
 * @param ask where to, and how
 */
async function assignAll(tx: Tx, winnieId: string, ask: AssignBody): Promise<void> {
  const { target } = ask;
  const ofWinnie = eq(challenge.winnieId, winnieId);
  if (target === "bench") {
    await tx.update(challenge).set({ allPlayers: false }).where(and(ofWinnie, eq(challenge.allPlayers, true)));
    return;
  }

  await openChallenge(tx, winnieId, target);

  if (ask.mode === "remove") {
    await tx.update(challenge).set({ allPlayers: false }).where(and(ofWinnie, eq(challenge.id, target)));
    return;
  }

  const [anyone] = await tx.select({ id: player.id }).from(player).where(eq(player.winnieId, winnieId)).limit(1);
  if (!anyone)
    throw apiError("no-players");

  if (!await severalAtOnceOn(tx, winnieId)) {
    await tx.update(challenge).set({ allPlayers: false }).where(and(ofWinnie, ne(challenge.id, target), eq(challenge.allPlayers, true)));
    await tx.update(challenge).set({ allPlayers: true }).where(and(ofWinnie, eq(challenge.id, target)));
    await tx.delete(assignment).where(inArray(assignment.challengeId, tx.select({ id: challenge.id }).from(challenge).where(ofWinnie)));
    return;
  }

  if (ask.mode === "move" && ask.from !== target)
    await tx.update(challenge).set({ allPlayers: false }).where(and(ofWinnie, eq(challenge.id, ask.from!)));
  await tx.update(challenge).set({ allPlayers: true }).where(and(ofWinnie, eq(challenge.id, target)));
  await tx.delete(assignment).where(eq(assignment.challengeId, target));
}

/**
 * Whether a Player can be on several Challenges at once on the Winnie (#684).
 * @param tx the write's transaction
 * @param winnieId the Winnie the request names
 * @returns its "several at once"; off for none
 */
async function severalAtOnceOn(tx: Tx, winnieId: string): Promise<boolean> {
  const [found] = await tx.select({ severalAtOnce: winnie.severalAtOnce }).from(winnie).where(eq(winnie.id, winnieId));
  return found?.severalAtOnce ?? false;
}

/**
 * Checks that a Challenge of the Winnie takes Players: it is on the Winnie and Open.
 * @param tx the write's transaction
 * @param winnieId the Winnie the request names
 * @param challengeId the one a Player or All is put on or taken off
 */
async function openChallenge(tx: Tx, winnieId: string, challengeId: string): Promise<void> {
  const [onto] = await tx.select({ status: challenge.status })
    .from(challenge)
    .where(and(eq(challenge.id, challengeId), eq(challenge.winnieId, winnieId)));
  if (!onto)
    throw apiError("challenge-not-found");
  if (onto.status === "won")
    throw apiError("challenge-won");
}

/**
 * A Challenge has just been Won (it was not Won before): its Players are recorded as its winners, with their names at
 * this moment, and go back to the Bench. A Challenge with All records every Player the Winnie has, in the team's order,
 * and its All ends (#684), marked as All's so the Won's post says All played it (#686). A record of an earlier Won is
 * replaced. Called by `winChallengeIn`, the one place every Won
 * goes through, in the Won's transaction; the rows stay readable once it has committed, for the Won's Discord post
 * (#686).
 * @param tx the Won's transaction
 * @param challengeId the Challenge that was Won
 */
export async function recordWinners(tx: Tx, challengeId: string): Promise<void> {
  await tx.delete(winner).where(eq(winner.challengeId, challengeId));
  const [won] = await tx.select({ winnieId: challenge.winnieId, allPlayers: challenge.allPlayers })
    .from(challenge)
    .where(eq(challenge.id, challengeId));
  if (!won)
    return;
  const players = won.allPlayers
    ? await tx.select({ playerId: player.id, name: player.name })
        .from(player)
        .where(eq(player.winnieId, won.winnieId))
        .orderBy(...TEAM_ORDER)
    : await tx.select({ playerId: player.id, name: player.name })
        .from(assignment)
        .innerJoin(player, eq(assignment.playerId, player.id))
        .where(eq(assignment.challengeId, challengeId))
        .orderBy(asc(assignment.assignedAt), asc(assignment.playerId));
  if (players.length) {
    await tx.insert(winner).values(players.map((p, position) => ({
      challengeId,
      ...p,
      position,
      viaAll: won.allPlayers,
    })));
  }
  await tx.delete(assignment).where(eq(assignment.challengeId, challengeId));
  if (won.allPlayers)
    await tx.update(challenge).set({ allPlayers: false }).where(eq(challenge.id, challengeId));
}

/**
 * A Challenge has been un-won (#856): its Winners go back on it, by the rule the Workspace predicts with too
 * (`winnersBack`). A Winner whose Player is still on the team goes back as that Player where "several at once" is on or
 * that Player stands on the Bench, in the record's order; a Winning All goes back as All where "several at once" is on
 * or the whole team stands on the Bench. Nobody is pulled off the Challenge they play now. Called by
 * `winnersBackOnUnwin` before it forgets them, on every un-win; never by a Reset.
 * @param tx the un-win's transaction
 * @param challengeId the Challenge that is Open again
 * @returns whether All went back on it
 */
export async function putWinnersBack(tx: Tx, challengeId: string): Promise<boolean> {
  const winners = await tx.select({ playerId: winner.playerId, all: winner.viaAll })
    .from(winner)
    .where(eq(winner.challengeId, challengeId))
    .orderBy(asc(winner.position), asc(winner.id));
  const [unwon] = await tx.select({ winnieId: challenge.winnieId, severalAtOnce: winnie.severalAtOnce })
    .from(challenge)
    .innerJoin(winnie, eq(challenge.winnieId, winnie.id))
    .where(eq(challenge.id, challengeId));
  if (!winners.length || !unwon)
    return false;

  const open = and(eq(challenge.winnieId, unwon.winnieId), ne(challenge.status, "won"));
  const all = await tx.select({ id: challenge.id }).from(challenge).where(and(open, eq(challenge.allPlayers, true)));
  const back = winnersBack(challengeId, winners, {
    severalAtOnce: unwon.severalAtOnce,
    players: await tx.select({ id: player.id }).from(player).where(eq(player.winnieId, unwon.winnieId)),
    assignments: await tx.select({ challengeId: assignment.challengeId, playerId: assignment.playerId })
      .from(assignment)
      .innerJoin(challenge, eq(assignment.challengeId, challenge.id))
      .where(open),
    all: all.map(c => c.id),
  });

  // One statement each, so they stand on it in the record's order (`assignedAt` is the statement's clock)
  for (const { id } of back.players)
    await tx.insert(assignment).values({ challengeId, playerId: id }).onConflictDoNothing();
  if (back.all)
    await tx.update(challenge).set({ allPlayers: true }).where(eq(challenge.id, challengeId));
  return back.all;
}

/**
 * A Challenge has been un-won or Reset: who won it is forgotten. An un-win has put its Winners back first
 * (`putWinnersBack`); a Reset puts nobody back. Called by `winnersBackOnUnwin` and `resetRun`, in their transaction.
 * @param tx the un-win's or the Reset's transaction
 * @param challengeId the Challenge that is Open again
 */
export async function forgetWinners(tx: Tx, challengeId: string): Promise<void> {
  await tx.delete(winner).where(eq(winner.challengeId, challengeId));
}
