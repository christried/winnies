import type { Group } from "../../shared/utils/sort-challenge";
import type { MessageKey, Translate } from "./translate";

// Reordering inside a Group (#421, #181): the arithmetic of the drag, without the DOM. `useReorder` measures the rows
// and moves them; the keyboard (#422) steps through the same Groups with `keyStep` and `moved`, and says so. A press on
// a row's body becomes a drag by `pressMayDrag` and `pressDrags` (#663).

/** The sticky toast of an order that could not be saved (#421): the list shows the saved order again. */
export const REORDER_FAILED: MessageKey = "workspace.reorder.failed";

/** A row of the list as the drag measures it when it starts. */
export interface ReorderRow {
  /** Its top edge, in px from any common origin */
  top: number;
  /** Its height in px */
  height: number;
  /** Its Group (`groupOf`): a row is only ever placed among the rows of its own; null for a row the list has no Group for */
  group: Group | null;
}

/** The first and the last index of a Group in the list. */
export interface GroupRange {
  first: number;
  last: number;
}

/**
 * The rows a row may be placed among: its Group, which is one unbroken run of the list.
 * @param rows the list's rows, in order; only their Group is read
 * @param index the row
 * @returns the first and the last index of the row's Group
 */
export function groupRange(rows: readonly Pick<ReorderRow, "group">[], index: number): GroupRange {
  const group = rows[index]?.group;
  let first = index;
  let last = index;
  while (first > 0 && rows[first - 1]?.group === group)
    first--;
  while (last < rows.length - 1 && rows[last + 1]?.group === group)
    last++;
  return { first, last };
}

/**
 * The middle of the space between a row and the one above it: a dragged row whose own middle crosses it takes the
 * other's place. With rows of one height that is half a row's way, as the prototype rounds it.
 * @param rows the list's rows
 * @param index the lower row
 * @returns the line, in the rows' px
 */
function lineAbove(rows: readonly ReorderRow[], index: number): number {
  const upper = rows[index - 1]!;
  return (upper.top + upper.height + rows[index]!.top) / 2;
}

/**
 * The slot a dragged row is over: the place it would take if it were dropped now. It never leaves the row's Group; a
 * row carried past the Group's edge is at the edge.
 * @param rows the list's rows as they lay when the drag started
 * @param from the dragged row's index
 * @param dy how far the row was carried, in px, down being positive
 * @returns the index of the slot
 */
export function dragSlot(rows: readonly ReorderRow[], from: number, dy: number): number {
  const row = rows[from];
  if (!row)
    return from;
  const { first, last } = groupRange(rows, from);
  const middle = row.top + row.height / 2 + dy;
  let to = from;
  while (to < last && middle > lineAbove(rows, to + 1))
    to++;
  while (to > first && middle < lineAbove(rows, to))
    to--;
  return to;
}

/**
 * How far each row moves to make room while the dragged row is over a slot (R20): the rows it passed close up by the
 * dragged row's height and the gap.
 * @param rows the list's rows as they lay when the drag started
 * @param from the dragged row's index
 * @param to the slot
 * @returns each row's move in px, down being positive; 0 for the dragged row and the rows it did not pass
 */
export function roomShifts(rows: readonly ReorderRow[], from: number, to: number): number[] {
  const row = rows[from];
  return rows.map((_, index) => {
    if (!row)
      return 0;
    if (from < to && index > from && index <= to)
      return row.top - rows[from + 1]!.top;
    if (to < from && index >= to && index < from) {
      const above = rows[from - 1]!;
      return row.top + row.height - (above.top + above.height);
    }
    return 0;
  });
}

/**
 * Where the dashed slot sits: the place the dragged row lands in once its neighbours have made room.
 * @param rows the list's rows as they lay when the drag started
 * @param from the dragged row's index
 * @param to the index the row would take
 * @returns the slot's top edge, in the rows' px
 */
export function slotTop(rows: readonly ReorderRow[], from: number, to: number): number {
  const row = rows[from];
  const target = rows[to];
  if (!row || !target)
    return 0;
  return to > from
    ? target.top + target.height - row.height
    : target.top;
}

/**
 * The list with one item moved to another place.
 * @param items the list, in order
 * @param from the item's index
 * @param to the index it takes
 * @returns a new list
 */
export function moved<T>(items: readonly T[], from: number, to: number): T[] {
  const next = [...items];
  const [item] = next.splice(from, 1);
  if (item !== undefined)
    next.splice(to, 0, item);
  return next;
}

// A PRESS ON A ROW (#663): a mouse or a pen drags a row from anywhere on it but its controls, once the press has moved
// past the threshold. A press that moves less is a click, so the game's click still opens the edit card. A finger keeps
// to the grip, so the list still scrolls under it.

/** How far a press on a row moves, in px, before it drags the row: a press that moves no further is a click. */
export const DRAG_THRESHOLD = 5;

/**
 * What a press on a row never drags from: the row's controls, and the parts it marks `data-no-drag` (the Counter, the
 * Loss counter, the Note button and the menu, with what they open inside the row).
 */
export const NOT_DRAGGED = "a[href], button, input, select, textarea, [data-no-drag]";

/**
 * Whether a press on a row may drag it: a mouse's main button or a pen's tip. A finger scrolls the page instead.
 * @param press the pointer going down
 * @param press.pointerType the kind of pointer
 * @param press.button the button that went down
 * @returns true for a mouse's main button or a pen
 */
export function pressMayDrag(press: Pick<PointerEvent, "pointerType" | "button">): boolean {
  return press.button === 0 && (press.pointerType === "mouse" || press.pointerType === "pen");
}

/**
 * Whether a press has moved far enough to drag its row.
 * @param dx how far the pointer moved sideways since it went down, in px
 * @param dy how far it moved down, in px
 * @returns true once it is further than `DRAG_THRESHOLD`, whichever way
 */
export function pressDrags(dx: number, dy: number): boolean {
  return Math.hypot(dx, dy) > DRAG_THRESHOLD;
}

// THE WINDOW'S EDGES (#670): a row carried near the window's top or bottom edge scrolls the page with it, by a finger or
// a mouse, so a row can be carried past what the screen shows.

/** How near the window's top or bottom edge, in px, a carried row's pointer starts to scroll the page. */
export const EDGE_ZONE = 64;
/** The most the page scrolls in one frame, in px: with the pointer at the edge or past it. */
export const EDGE_SPEED = 16;

/**
 * How far the page scrolls in one frame while a row is carried: faster the nearer the pointer is to an edge.
 * @param y the pointer's distance from the window's top, in px
 * @param height the window's height, in px
 * @returns px to scroll by, negative up, positive down, 0 away from both edges
 */
export function edgeScroll(y: number, height: number): number {
  const into = (distance: number) => Math.min(1, Math.max(0, (EDGE_ZONE - distance) / EDGE_ZONE));
  const up = into(y);
  const down = into(height - y);
  return Math.round((down - up) * EDGE_SPEED);
}

// THE KEYBOARD (#422): the grip picks a row up, the arrows step it through its Group, and every step is announced in the
// prototype's words (WorkspaceP6.dc.html). Positions are counted inside the Group, from 1.

/** The Groups' names, as the live region says them. */
export const GROUP_NAMES = {
  pinned: "workspace.reorder.groups.pinned",
  open: "workspace.reorder.groups.open",
  won: "workspace.reorder.groups.won",
} as const satisfies Record<Group, MessageKey>;

/** The grip's description: how the keyboard reorders. */
export const KEYBOARD_REORDER: MessageKey = "workspace.row.keyboardReorder";

/** The chip of a row picked up with the keyboard: the word, then its place, then the keys. */
export const PICKED_UP: MessageKey = "workspace.row.pickedUp";
/** The keys, on the chip. */
export const PICKED_UP_KEYS: MessageKey = "workspace.row.pickedUpKeys";

/** Where a row stands inside its Group. */
export interface GroupPlace {
  /** Its position in the Group, from 1 */
  position: number;
  /** How many rows the Group has */
  count: number;
  /** The Group, which the sentences name (`GROUP_NAMES`) */
  group: Group;
}

/**
 * Where a row stands inside its Group.
 * @param groups every row's Group (`groupOf`), in the list's order
 * @param index the row
 * @returns its position, the Group's size and the Group
 */
export function groupPlace(groups: readonly Group[], index: number): GroupPlace {
  const { first, last } = groupRange(groups.map(group => ({ group })), index);
  return {
    position: index - first + 1,
    count: last - first + 1,
    group: groups[index] ?? "open",
  };
}

/**
 * Where an arrow key takes a row: one place up or down, never out of its Group.
 * @param groups every row's Group (`groupOf`), in the list's order
 * @param index the row
 * @param direction -1 for up, 1 for down
 * @returns the index it takes, or null at its Group's edge
 */
export function keyStep(groups: readonly Group[], index: number, direction: -1 | 1): number | null {
  const to = index + direction;
  if (to < 0 || to >= groups.length || groups[to] !== groups[index])
    return null;
  return to;
}

/**
 * What the live region says when a row is picked up with the keyboard.
 * @param t the Owner's translate function
 * @param game the row's game
 * @param place where it stands
 * @returns "{game} picked up. Position {p} of {n} in {group}. Arrow keys move it, Space drops it, Escape cancels."
 */
export function pickedSentence(t: Translate, game: string, place: GroupPlace): string {
  return t("workspace.reorder.picked", {
    game,
    position: place.position,
    count: place.count,
    group: t(GROUP_NAMES[place.group]),
  });
}

/**
 * What the live region says after an arrow key moved the row.
 * @param t the Owner's translate function
 * @param game the row's game
 * @param place where it stands now
 * @returns "{game}, position {p} of {n}."
 */
export function movedSentence(t: Translate, game: string, place: GroupPlace): string {
  return t("workspace.reorder.moved", { game, position: place.position, count: place.count });
}

/**
 * What the live region says when the row is dropped.
 * @param t the Owner's translate function
 * @param game the row's game
 * @param place where it landed
 * @returns "{game} dropped at position {p} of {n}."
 */
export function droppedSentence(t: Translate, game: string, place: GroupPlace): string {
  return t("workspace.reorder.dropped", { game, position: place.position, count: place.count });
}

/**
 * What the live region says when Escape put the row back.
 * @param t the Owner's translate function
 * @param game the row's game
 * @param place where it is back at
 * @returns "Reorder cancelled. {game} is back at position {p}."
 */
export function cancelledSentence(t: Translate, game: string, place: GroupPlace): string {
  return t("workspace.reorder.cancelled", { game, position: place.position });
}

/**
 * What the live region says when an arrow key met the Group's edge.
 * @param t the Owner's translate function
 * @param direction -1 for up, 1 for down
 * @param group the row's Group
 * @returns "Top of {group}. It can’t go higher." or "Bottom of {group}. It can’t go lower."
 */
export function edgeSentence(t: Translate, direction: -1 | 1, group: Group): string {
  return t(direction < 0
    ? "workspace.reorder.top"
    : "workspace.reorder.bottom", {
    group: t(GROUP_NAMES[group]),
  });
}
