// Reordering inside a Group (#421, #181): the arithmetic of the drag, without the DOM. `useReorder` measures the rows
// and moves them; the keyboard (#422) steps through the same Groups with `groupRange` and `moved`.

/** The sticky toast of an order that could not be saved (#421): the list shows the saved order again. */
export const REORDER_FAILED = "Couldn’t save the new order. It’s back where it was.";

/** A row of the list as the drag measures it when it starts. */
export interface ReorderRow {
  /** Its top edge, in px from any common origin */
  top: number;
  /** Its height in px */
  height: number;
  /** Its Group (`groupOf`): a row is only ever placed among the rows of its own */
  group: number;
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
