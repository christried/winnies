// The sheet (#673, `03-components.md` December 2026 `sheet`): below 640px every menu and popover opens as a bottom sheet.
// Its grabber follows a finger down, and a pull of 80px or more closes it; a shorter one springs back.

import { isPhoneWidth } from "./phone";

/** How far a finger pulls the sheet down before letting go closes it, in px. */
const SWIPE_CLOSE_PX = 80;

/**
 * Whether a menu or a popover opening now opens as a sheet: the window is a phone's width.
 * @returns true below 640px
 */
export function opensAsSheet(): boolean {
  return isPhoneWidth();
}

/**
 * How far down the sheet follows the finger on its grabber: never above where it rests.
 * @param startY where the finger went down, in px from the viewport's top
 * @param y where it is now
 * @returns the pull, in px, 0 or more
 */
export function sheetPull(startY: number, y: number): number {
  return Math.max(0, y - startY);
}

/**
 * Whether a finger lifted after this pull closes the sheet.
 * @param pull the pull, from `sheetPull`
 * @returns true from 80px
 */
export function swipeCloses(pull: number): boolean {
  return pull >= SWIPE_CLOSE_PX;
}
