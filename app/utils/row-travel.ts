import type { ChallengeStatus } from "../../shared/constants";
import type { WinniesMotion } from "./motion/types";

// A row travels when its Group changes (#420, #181): a Won sinks to the Won Group, an un-win and an unpin take it back
// among its old neighbours, a pin lifts it to the Pinned Group. The place is the list's own (`sortChallenges`: the
// stored position inside the new Group, which a Won or a Pin never rewrites); this module only says which rows changed
// Group and moves them there with the engine's recipes (R16, R17, R18). Reordering inside a Group is not a Group change
// and travels by its own module (#421, #422).

/** The recipes the travel calls; a test passes a spy for them. */
export type RowTravelMotion = Pick<WinniesMotion, "flip" | "arc" | "land" | "sticker" | "tape" | "on">;

/** What the travel reads of a Challenge. */
export interface TravelRow {
  /** The row's key in the list */
  id: string;
  /** The game, for the live region's sentence */
  game: string;
  pinned: boolean;
  status: ChallengeStatus;
}

/** The list's three Groups, top to bottom (GLOSSARY: Group). */
export type RowGroup = "pinned" | "open" | "won";

/** A row whose Group changed. */
export interface GroupMove {
  id: string;
  game: string;
  from: RowGroup;
  to: RowGroup;
}

/**
 * The Group of a row, as `sortChallenges` sorts it: a Won row is in the Won Group, Pinned or not.
 * @param row the Challenge whose row it is
 * @returns pinned, open or won
 */
function groupOfRow(row: TravelRow): RowGroup {
  if (row.status === "won")
    return "won";
  return row.pinned
    ? "pinned"
    : "open";
}

/**
 * The rows that changed Group between two versions of a list. A row in only one of them (added, deleted, or another
 * Winnie's) has not moved.
 * @param before the list before the change
 * @param after the list after it
 * @returns each row in both whose Group differs, in the order of `after`
 */
export function groupMoves(before: readonly TravelRow[], after: readonly TravelRow[]): GroupMove[] {
  const was = new Map(before.map(row => [
    row.id,
    groupOfRow(row),
  ]));
  const moves: GroupMove[] = [];
  for (const row of after) {
    const from = was.get(row.id);
    const to = groupOfRow(row);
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
