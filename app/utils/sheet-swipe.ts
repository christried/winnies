/** A finger's way down the sheet's grabber, from where it went down to where it was lifted. */
export interface SheetSwipe {
  /** How far it moved down, in px; negative is up. */
  dy: number;
  /** The sheet's height, in px. */
  height: number;
  /** How long the finger was down, in ms. */
  ms: number;
}

/** The travel that closes a sheet whatever its height, in px: a tall sheet need not be dragged a third of the screen. */
const CLOSING_TRAVEL = 120;
/** The speed of a flick that closes a sheet however short it went, in px per ms. */
const FLICK_SPEED = 0.5;

/**
 * Whether a swipe down on the grabber closes the sheet (phone-part1.md `sheet`, #672): dragged down by a third of its
 * height or by 120 px, or flicked down. Anything less lets it settle back.
 * @param swipe the finger's way
 * @returns true when the sheet closes
 */
export function swipeCloses(swipe: SheetSwipe): boolean {
  const { dy, height, ms } = swipe;
  if (dy <= 0)
    return false;
  if (dy >= Math.min(height / 3, CLOSING_TRAVEL))
    return true;
  return ms > 0 && dy / ms >= FLICK_SPEED;
}

/**
 * Where the sheet stands while the finger drags it: it follows down, and never lifts above the bottom edge.
 * @param dy how far the finger has moved down, in px
 * @returns the sheet's offset down, in px
 */
export function sheetDragOffset(dy: number): number {
  return Math.max(0, dy);
}
