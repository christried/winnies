// Who plays what, as the Workspace shows it (#683, #684, spec #481): the Players on each Challenge and on the Bench, and
// All, worked out from the Winnie's team, its assignments and its Challenges' All, and the changes a write makes before
// the server answers, by the rules the server applies (`server/db/queries/players.ts`). A Won Challenge shows no chips: the
// server took its Players off with the Won, whichever write it was (the Win toggle, the Counter, an edit of the Target).
// It shows its Winners instead (spec #791, #799): who stood on it at the Won, or its All, as the server recorded them,
// which a Won records here too before the answer, an un-win puts back where the rules let them and forgets (#856), and
// a Reset forgets. Each prediction replaces the assignments and the Winners with a new list, and sets only the All marks
// it changes, so the optimistic write can put the old ones back. Explicit imports only, so a node test and a component
// test run it.

import type { WinnerView } from "../../server/db/schema/assignment";
import type { AssignMode } from "../../shared/schemas/player";
import { winnersBack } from "../../shared/utils/winners-back";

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
  /** Its Variant, the item's second line; empty for none. */
  spec: string;
}

/** Where a Player is put: a Challenge's id, or the Bench. */
export type PlaceTarget = string | "bench";

/** Whom a put moves: a Player, by id, or All (#684), which stands for the whole team. */
export const ALL = "all";

/**
 * Whether a row's chips overlap (#481, #743): from the sixth chip on they all do, on the Workspace, the Shared View and
 * the Overlay alike, live or as Winners. All is one chip, so it never overlaps.
 * @param all whether the row shows the All chip
 * @param count how many Player chips the row shows
 * @returns whether they overlap
 */
export function chipsOverlap(all: boolean | undefined, count: number): boolean {
  return !all && count >= 6;
}

/**
 * What a put asks (the assign's body without whom, #684): where to, how (`add`, `move` from a Challenge, or `remove` from
 * the target), and the Challenge a move leaves.
 */
export interface PlaceChange {
  target: PlaceTarget;
  mode: AssignMode;
  from?: string;
}

/**
 * One of a Won Challenge's Winners as the reads send them (spec #791, #799): the server's `WinnerView`, which holds no
 * date, so it arrives as it is.
 */
export type Winner = WinnerView;

/** A Won Challenge's Winners as its row shows them: faded, never moved (#855). */
export interface RowWinners {
  /** It was Won with All: the faded All chip stands for them */
  all: boolean;
  /**
   * The Winners in the record's order, by the name they had at the Won, each with their Player's colour, or null once
   * that Player is removed: their colour is gone with them.
   */
  players: { name: string; initials: string; colour: number | null }[];
  /**
   * The faded All disc's slices: the colours of the Winners still on the team, in the record's order. A removed
   * Player's colour is gone with them, and a Player added since never won it.
   */
  colours: number[];
}

/** What a Winnie holds of who plays what. */
export interface TeamWinnie<P extends { id: string } = { id: string }> {
  /** "A Player can be on several Challenges at once" (#684); absent is off */
  severalAtOnce?: boolean;
  /** The team, in the order the Players were added */
  players: P[];
  /** Its Challenges, in the list's order: `allPlayers` is All (#684) */
  challenges: { id: string; status: string; allPlayers?: boolean }[];
  assignments: Placement[];
}

/** What a Winnie holds of its Winners (#799): its team as the chips show it, and each Won Challenge's Winners. */
export interface WinnersWinnie extends TeamWinnie<{ id: string; name: string; initials: string; colour: number }> {
  /** Each Won Challenge's Winners, as the read sent them or a Won recorded them; absent is none */
  winners?: Winner[];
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
 * Whether a Challenge shows All (#684): an Open one marked All; a Won one never.
 * @param winnie its Challenges
 * @param challengeId which
 * @returns true when the whole team plays it
 */
export function allOn(winnie: TeamWinnie, challengeId: string): boolean {
  const challenge = winnie.challenges.find(c => c.id === challengeId);
  return challenge?.allPlayers === true && challenge.status !== "won";
}

/**
 * The Players on the Bench, in the team's order. With "several at once" that is every Player, wherever they stand, so
 * the Owner puts the same Player on as many Challenges as they like from it (spec #849 story 7). Under the one-Challenge
 * rule it is those on no Open Challenge, and All on an Open Challenge is every Player on it (#798), so the Bench seats
 * nobody until All is off it or its Challenge is Won. The one place the Bench's seats come from, on every Bench.
 * @param winnie its team, Challenges and assignments
 * @returns them
 */
export function benchOf<P extends { id: string }>(winnie: TeamWinnie<P>): P[] {
  if (winnie.severalAtOnce)
    return winnie.players;
  if (winnie.challenges.some(c => allOn(winnie, c.id)))
    return [];
  const playing = new Set(liveAssignments(winnie).map(a => a.playerId));
  return winnie.players.filter(p => !playing.has(p.id));
}

/**
 * Where a Player or All stands: the Open Challenges they are on, none on the Bench.
 * @param winnie its team, Challenges and assignments
 * @param who a Player's id, or `ALL`
 * @returns the Challenges' ids: a Player's in the order they were put on, All's in the list's order
 */
export function placesOf(winnie: TeamWinnie, who: string): string[] {
  if (who === ALL)
    return winnie.challenges.filter(c => allOn(winnie, c.id)).map(c => c.id);
  return liveAssignments(winnie).filter(a => a.playerId === who).map(a => a.challengeId);
}

/**
 * Sets a Challenge's All, in place: only one whose All changes is touched, so the write puts back only what it changed.
 * @param winnie the Winnie that is shown
 * @param challengeId which; one not on the Winnie is left alone
 * @param all whether the whole team plays it
 */
function markAll(winnie: TeamWinnie, challengeId: string, all: boolean): void {
  const challenge = winnie.challenges.find(c => c.id === challengeId);
  if (challenge && (challenge.allPlayers ?? false) !== all)
    challenge.allPlayers = all;
}

/**
 * Puts a Player or All on a Challenge, takes them off one, or puts them back on the Bench, as the server will
 * (`server/db/queries/players.ts`). A Player put on a Challenge stands last on it. Under the one-Challenge rule an add or
 * a move takes them off every other Challenge, and ends All wherever it is, the others going back to the Bench (#798);
 * All put on a Challenge takes every Player off every Challenge and All off every other one. With "several at once" an
 * add keeps a Player where they were, a move takes them off the Challenge it leaves alone, a single Player ends All
 * only where they are put, and All sends the Challenge's own Players off it and moves nobody else. All goes on no
 * Challenge of a Winnie without Players. Put where they already stand, nothing changes.
 * @param winnie the Winnie that is shown
 * @param who a Player's id, or `ALL`
 * @param change where to, and how
 */
export function predictAssign(winnie: TeamWinnie, who: string, change: PlaceChange): void {
  const { target, mode, from } = change;
  if (who === ALL) {
    predictAll(winnie, change);
    return;
  }
  const mine = (a: Placement) => a.playerId === who;
  if (target === "bench" || mode === "remove") {
    const off = (a: Placement) => mine(a) && (target === "bench" || a.challengeId === target);
    if (winnie.assignments.some(off))
      winnie.assignments = winnie.assignments.filter(a => !off(a));
    return;
  }
  const leaves = winnie.severalAtOnce
    ? (a: Placement) => mode === "move" && a.challengeId === from && from !== target
    : (a: Placement) => a.challengeId !== target;
  const kept = winnie.assignments.filter(a => !(mine(a) && leaves(a)));
  const there = kept.some(a => mine(a) && a.challengeId === target);
  if (there && kept.length !== winnie.assignments.length) {
    winnie.assignments = kept;
  }
  else if (!there) {
    winnie.assignments = [
      ...kept,
      { challengeId: target, playerId: who },
    ];
  }
  // A single Player ends All where they are put; under the one-Challenge rule All everywhere (#798), as it stood for them
  for (const challenge of winnie.challenges) {
    if (!winnie.severalAtOnce || challenge.id === target)
      markAll(winnie, challenge.id, false);
  }
}

/**
 * All's part of `predictAssign`.
 * @param winnie the Winnie that is shown
 * @param change where to, and how
 */
function predictAll(winnie: TeamWinnie, change: PlaceChange): void {
  const { target, mode, from } = change;
  if (target === "bench") {
    for (const challenge of winnie.challenges)
      markAll(winnie, challenge.id, false);
    return;
  }
  if (mode === "remove") {
    markAll(winnie, target, false);
    return;
  }
  // No team, no All (#798): the server refuses it
  if (!winnie.players.length)
    return;
  if (!winnie.severalAtOnce) {
    // Under the one-Challenge rule All is every Player on its Challenge (#798): nobody stays on another, nor All
    for (const challenge of winnie.challenges)
      markAll(winnie, challenge.id, challenge.id === target);
    if (winnie.assignments.length)
      winnie.assignments = [];
    return;
  }
  if (mode === "move" && from !== undefined && from !== target)
    markAll(winnie, from, false);
  markAll(winnie, target, true);
  if (winnie.assignments.some(a => a.challengeId === target))
    winnie.assignments = winnie.assignments.filter(a => a.challengeId !== target);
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
 * A Won Challenge's Winners (spec #791, #799): who stood on it at the Won, or its All, in the record's order, by the
 * names of that moment. An Open Challenge has none, whatever the Workspace still holds.
 * @param winnie its team, its Challenges and its Winners
 * @param challengeId which Challenge's row is drawn
 * @returns its Winners, or null for none
 */
export function winnersOn(winnie: Omit<WinnersWinnie, "assignments">, challengeId: string): RowWinners | null {
  if (winnie.challenges.find(c => c.id === challengeId)?.status !== "won")
    return null;
  const mine = (winnie.winners ?? []).filter(w => w.challengeId === challengeId);
  if (!mine.length)
    return null;
  const colours = new Map(winnie.players.map(p => [p.id, p.colour]));
  return {
    all: mine.some(w => w.all),
    players: mine.map(({ name, initials, playerId }) => ({
      name,
      initials,
      colour: playerId === null
        ? null
        : colours.get(playerId) ?? null,
    })),
    colours: mine.flatMap(w => w.playerId !== null && colours.has(w.playerId)
      ? [
          colours.get(w.playerId)!,
        ]
      : []),
  };
}

/**
 * A Won sends its Challenge's Players back to the Bench and ends its All, after recording them as its Winners, as the
 * server does (`recordWinners`): the Players on it in the order they were put on, or with All the whole team in its
 * order. Nobody else moves. A Challenge whose Players have gone already (the Won's answer after its prediction) keeps
 * the Winners it has.
 * @param winnie the Winnie that is shown
 * @param challengeId the Challenge that was Won
 */
export function predictWonPlayers(winnie: WinnersWinnie, challengeId: string): void {
  const all = winnie.challenges.find(c => c.id === challengeId)?.allPlayers === true;
  const byId = new Map(winnie.players.map(p => [p.id, p]));
  const won = all
    ? winnie.players
    : winnie.assignments.filter(a => a.challengeId === challengeId).flatMap(a => byId.get(a.playerId) ?? []);
  if (won.length) {
    winnie.winners = [
      ...(winnie.winners ?? []).filter(w => w.challengeId !== challengeId),
      ...won.map(({ id, name, initials }) => ({
        challengeId,
        playerId: id,
        name,
        initials,
        all,
      })),
    ];
  }
  if (winnie.assignments.some(a => a.challengeId === challengeId))
    winnie.assignments = winnie.assignments.filter(a => a.challengeId !== challengeId);
  markAll(winnie, challengeId, false);
}

/**
 * A Won records the Challenge's Winners and sends its Players back to the Bench (`predictWonPlayers`); an un-win, by
 * whichever write, puts them back where the rules let them and forgets them (`predictUnwonPlayers`). The one place a
 * Won's or an un-win's prediction, and the server's row that replaces it, go through for the Winners. A Won reads the
 * Challenge as it was before the change, as a Won's answer has ended its All already; an un-win sets All on the
 * Challenge the Winnie shows after it.
 * @param winnie the Winnie that is shown
 * @param challengeId the Challenge that is Won or Open again
 * @param won whether it is Won
 */
export function predictWinners(winnie: WinnersWinnie, challengeId: string, won: boolean): void {
  if (won)
    predictWonPlayers(winnie, challengeId);
  else
    predictUnwonPlayers(winnie, challengeId);
}

/**
 * An un-win puts the Challenge's Winners back on it where the Winnie's rules let them, by the server's rule
 * (`winnersBack`, #856): each Winner whose Player is still on the team as that Player, last on it in the record's order,
 * or a Winning All as All. Nobody is pulled off the Challenge they play now. Then it forgets who won it, as the server
 * does (`putWinnersBack`, then `forgetWinners`). A Challenge without Winners changes nothing.
 * @param winnie the Winnie that is shown
 * @param challengeId the Challenge that is Open again
 */
export function predictUnwonPlayers(winnie: WinnersWinnie, challengeId: string): void {
  const mine = (w: Winner) => w.challengeId === challengeId;
  const winners = (winnie.winners ?? []).filter(mine);
  if (!winners.length)
    return;

  const back = winnersBack(challengeId, winners, {
    severalAtOnce: winnie.severalAtOnce ?? false,
    players: winnie.players,
    assignments: liveAssignments(winnie),
    all: placesOf(winnie, ALL),
  });
  const there = (playerId: string) => winnie.assignments.some(a => a.challengeId === challengeId && a.playerId === playerId);
  const added = back.players.filter(p => !there(p.id));
  if (added.length) {
    winnie.assignments = [
      ...winnie.assignments,
      ...added.map(p => ({ challengeId, playerId: p.id })),
    ];
  }
  if (back.all)
    markAll(winnie, challengeId, true);
  winnie.winners = winnie.winners!.filter(w => !mine(w));
}

/**
 * A Reset forgets who won every Challenge and puts nobody back (#735, #856), as the server does (`forgetWinners`).
 * @param winnie the Winnie that is shown
 */
export function predictResetPlayers(winnie: Pick<WinnersWinnie, "winners">): void {
  if (winnie.winners?.length)
    winnie.winners = [];
}
