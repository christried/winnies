import type { PlaceChange } from "./players";

// Dragging a Player's chip (#683, frame 30e): the arithmetic of `usePlayerDrag`, which follows the pointer. A press on a
// chip drags it once it has moved 6px (a press that moves less is a click and opens the chip's menu). Carried over an
// Open row it would land there; over a Won row or the add form, nowhere; anywhere else off the list, off its row.
// A drop that changes nothing (back where it came from, or where nothing takes it) says nothing. Explicit imports only,
// so a node test runs it.

/** How far a press on a chip moves, in px, before it drags the chip. */
export const PLAYER_DRAG_THRESHOLD = 6;

/**
 * Whether a press on a chip has moved far enough to drag it.
 * @param dx how far the pointer moved sideways since it went down, in px
 * @param dy how far it moved down, in px
 * @returns true from 6px on, whichever way
 */
export function chipDrags(dx: number, dy: number): boolean {
  return Math.hypot(dx, dy) >= PLAYER_DRAG_THRESHOLD;
}

/**
 * Whether a press may drag a chip: a mouse's main button, a finger or a pen. A chip is `touch-action: none`, so a finger
 * that starts on it drags it and does not scroll the page.
 * @param press the pointer going down
 * @param press.pointerType the kind of pointer
 * @param press.button the button that went down; a finger and a pen's tip are 0
 * @returns false for any other button
 */
export function chipMayDrag(press: Pick<PointerEvent, "pointerType" | "button">): boolean {
  return press.button === 0;
}

/** Where a carried chip would land now. */
export type DropTarget
  = | { kind: "row"; challengeId: string }
    | { kind: "bench" }
    | { kind: "none" };

/** What lies under the pointer, as the Workspace marks it. */
export interface UnderPointer {
  /** The Challenge of the row under the pointer, or null off the list's rows */
  row: string | null;
  /** That row is Won */
  wonRow: boolean;
  /** A part that takes no chip (`data-no-drop`): the add form */
  noDrop: boolean;
}

/**
 * Where a chip carried over this would land: an Open row takes it; a Won row and the add form take nothing; anywhere
 * else sends it back to the Bench.
 * @param under what lies under the pointer
 * @returns the row it would land on, the Bench, or nowhere
 */
export function dropTargetOf(under: UnderPointer): DropTarget {
  if (under.row !== null) {
    return under.wonRow
      ? { kind: "none" }
      : { kind: "row", challengeId: under.row };
  }
  return under.noDrop
    ? { kind: "none" }
    : { kind: "bench" };
}

/**
 * What a drop asks for, if anything (#684): onto a row from the Bench, an add; from another row, a move from that one;
 * off the list, the chip's Player goes back to the Bench, off every Challenge they stand on (spec #481 stories 22, 31).
 * With "several at once" a Player keeps their seat on the Bench while on Challenges (spec #849), so a seat dropped onto
 * a row they already stand on changes nothing.
 * @param from the Challenge the chip came from, or null from the Bench
 * @param target where it was let go
 * @param standsOn the Open Challenges the chip's Player, or All, stands on
 * @returns what to put where, or null when the drop changes nothing
 */
export function dropChange(from: string | null, target: DropTarget, standsOn: readonly string[] = []): PlaceChange | null {
  if (target.kind === "row") {
    if (target.challengeId === from || (from === null && standsOn.includes(target.challengeId)))
      return null;
    return from === null
      ? { target: target.challengeId, mode: "add" }
      : { target: target.challengeId, mode: "move", from };
  }
  if (target.kind === "bench") {
    return from === null
      ? null
      : { target: "bench", mode: "add" };
  }
  return null;
}
