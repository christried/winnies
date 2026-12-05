import type { ChallengeStatus } from "../../shared/constants";
import type { Group } from "../../shared/utils/sort-challenge";
import type { WinniesMotion } from "./motion/types";
import { groupOf } from "../../shared/utils/sort-challenge";

// A row travels when its Group changes (#420, #181): a Won sinks to the Won Group, an un-win and an unpin take it back
// among its old neighbours, a pin lifts it to the Pinned Group. The place is the list's own (`sortChallenges`: the
// stored position inside the new Group, which a Won or a Pin never rewrites); this module only says which rows changed
// Group and moves them there with the engine's recipes (R16, R17, R18). Reordering inside a Group is not a Group change
// and travels by its own module (#421, #422). A duplicated Challenge's copy slides in below its original on the same
// FLIP (R15, #418).

/** The recipes the travel calls; a test passes a spy for them. */
export type RowTravelMotion = Pick<WinniesMotion, "flip" | "arc" | "land" | "sticker" | "tape" | "clone" | "jelly" | "on">;

/** What the travel reads of a Challenge. */
export interface TravelRow {
  /** The row's key in the list */
  id: string;
  /** The game, for the live region's sentence */
  game: string;
  pinned: boolean;
  status: ChallengeStatus;
  /** The Group the list draws the row in, where that is not its own: a Won row stays put while its moment plays (#521) */
  group?: Group;
}

/** A row whose Group changed. */
export interface GroupMove {
  id: string;
  game: string;
  from: Group;
  to: Group;
}

/**
 * The Group a list draws a row in: the one it is held in, else its own.
 * @param row a Challenge's row, with the Group it is held in if it is
 * @returns the Group whose rows it is drawn among
 */
export function shownGroup(row: Pick<TravelRow, "pinned" | "status" | "group">): Group {
  return row.group ?? groupOf(row);
}

/**
 * The rows that changed Group between two versions of a list, by the Group each is drawn in. A row in only one of them
 * (added, deleted, or another Winnie's) has not moved.
 * @param before the list before the change
 * @param after the list after it
 * @returns each row in both whose Group differs, in the order of `after`
 */
export function groupMoves(before: readonly TravelRow[], after: readonly TravelRow[]): GroupMove[] {
  const was = new Map(before.map(row => [
    row.id,
    shownGroup(row),
  ]));
  const moves: GroupMove[] = [];
  for (const row of after) {
    const from = was.get(row.id);
    const to = shownGroup(row);
    if (from && from !== to)
      moves.push({ id: row.id, game: row.game, from, to });
  }
  return moves;
}

/**
 * Moves the list from the places captured before a change to its places now. A Won row arcs down and lands with its
 * sticker (R17), an un-won row slides back with the plain flip (R18), a pinned or unpinned row arcs (R16) and a pinned
 * one slaps its tape on. Every other row makes room with the plain flip. Under reduced motion the recipes draw nothing,
 * so every row changes place without travelling.
 * @param m the surface's motion instance
 * @param prev the rows' boxes, `m.capture`d before the change
 * @param rows every row of the list with its key, read after the change
 * @param moves the rows that changed Group (`groupMoves`)
 * @param scale the surface's UI scale, as `m.flip`'s `sc`
 */
export function travelRows(
  m: RowTravelMotion,
  prev: Map<string, DOMRect>,
  rows: [string, HTMLElement][],
  moves: readonly GroupMove[],
  scale = 1,
): void {
  const byId = new Map(moves.map(move => [move.id, move]));
  m.flip(prev, rows, scale, (key, el, dy) => {
    const move = byId.get(key);
    if (!move)
      return undefined;
    const far = Math.abs(dy) > 1;

    if (move.to === "won") {
      // The parts are read when the row arrives: the sticker exists only once the row is Won.
      const settle = () => {
        m.land(el.querySelector<HTMLElement>("[data-mid]"));
        m.sticker(el.querySelector<HTMLElement>("[data-sticker]"));
      };
      if (far && m.on("resp"))
        m.arc(el, dy, settle);
      else
        settle();
      return true;
    }

    if (move.from === "won")
      return undefined;

    if (far)
      m.arc(el, dy);
    // The tape waits for the travel itself (`--dur-travel`), so it lands on the row where the row arrives.
    if (move.to === "pinned")
      m.tape(el.querySelector<HTMLElement>("[data-tape]"));
    return far || undefined;
  });
}

/** A duplicated Challenge's copy and the Challenge it copies. */
export interface DuplicatedRow {
  /** The copy's key in the list */
  id: string;
  /** The original's key */
  original: string;
}

/** How far the copy slides when its original is gone from the list: one row and the gap (`--row-h` + `--row-gap`), as the prototype has it. */
const ROW_PITCH = 90;

/**
 * Moves the list from the places captured before a duplicate to its places now (R15, WinniesWorkspace.dc.html
 * `duplicate`): the copy starts on top of its original and slides into the slot below, the original gets a half jelly,
 * and every other row makes room with the plain flip. Under reduced motion the recipes draw nothing.
 * @param m the surface's motion instance
 * @param prev the rows' boxes, `m.capture`d before the copy was in the list
 * @param rows every row of the list with its key, read once the copy is in it
 * @param copy the copy and its original
 * @param scale the surface's UI scale, as `m.flip`'s `sc`
 */
export function cloneRow(
  m: RowTravelMotion,
  prev: Map<string, DOMRect>,
  rows: [string, HTMLElement][],
  copy: DuplicatedRow,
  scale = 1,
): void {
  const original = rows.find(([key]) => key === copy.original)?.[1];
  if (original)
    m.jelly("resp", original.querySelector<HTMLElement>("[data-mid]"), 0.5);
  m.flip(prev, rows, scale, (key, el) => {
    if (key !== copy.id)
      return undefined;
    m.clone(el, original
      ? (el.getBoundingClientRect().top - original.getBoundingClientRect().top) / scale
      : ROW_PITCH);
    return true;
  });
}
