import { expect } from "storybook/test";

// A story on a phone (#673, spec #165): the story runner's `phone` viewport, 390 × 844 (`.storybook/vitest.setup.ts`),
// and the checks every phone story makes of the layout the hand-off draws there.

/** The story's parameters for the phone viewport. */
export const PHONE_STORY = {
  viewport: { defaultViewport: "phone" },
};

/** Checks that the story renders at the phone's width and the page never scrolls sideways. */
export function expectPhoneWidth() {
  const root = document.documentElement;
  expect(root.clientWidth, "the phone's width").toBe(390);
  expect(root.scrollWidth, "the page scrolls sideways").toBeLessThanOrEqual(root.clientWidth);
}

/**
 * Checks that a menu or a popover opened as a sheet: docked to the bottom edge at the full width.
 * @param part the menu, or the popover's panel, inside the sheet
 */
export function expectSheet(part: HTMLElement) {
  // A menu or a group sits inside the sheet's card; a dialog is the sheet, and holds the card.
  const sheet = part.closest<HTMLElement>("[data-sheet]") ?? part.querySelector<HTMLElement>("[data-sheet]");
  expect(sheet, "a sheet").not.toBeNull();
  const box = sheet!.getBoundingClientRect();
  expect(Math.round(box.bottom), "docked to the bottom edge").toBe(document.documentElement.clientHeight);
  expect(box.left).toBe(0);
  expect(box.width).toBe(document.documentElement.clientWidth);
}

/**
 * Checks a Challenge row's three lines on a phone (frame 04-phone): the grip, the game and the menu first; then the
 * Challenge Timer on the left and start or pause and Win on the right; then the Counter, centred, when it has one.
 * @param row the row's list item
 */
export function expectPhoneRowLines(row: HTMLElement) {
  const box = (el: Element | null) => el!.getBoundingClientRect();
  const card = box(row.querySelector("[data-mid]"));
  const grip = box(row.querySelector("[data-grip]"));
  const game = box(row.querySelector("[data-name]"));
  const timer = box(row.querySelector("[role=timer]"));
  // The play toggle (its icon) and the Win toggle (a switch): found by their parts, so the German run finds them too.
  const toggles = [
    row.querySelector("[data-icon]")!.closest("button"),
    row.querySelector("[role=switch]"),
  ].map(box);
  expect(grip.height, "the grip is a thumb's height").toBeGreaterThanOrEqual(44);
  expect(timer.top, "the play bar under the game").toBeGreaterThan(game.bottom);
  expect(timer.left, "the timer on the left").toBeLessThan(card.left + 80);
  for (const toggle of toggles) {
    expect(toggle.top, "the toggles on the play bar").toBeGreaterThan(game.bottom);
    expect(toggle.width, "a thumb's 48px").toBe(48);
  }
  expect(Math.max(...toggles.map(b => b.right)), "Win at the right").toBeGreaterThan(card.right - 24);
  const counter = row.querySelector("[data-row-counter]");
  if (counter) {
    const c = box(counter.firstElementChild);
    expect(c.top, "the Counter under the play bar").toBeGreaterThan(Math.max(...toggles.map(b => b.bottom)));
    expect(Math.abs((c.left + c.right) / 2 - (card.left + card.right) / 2), "the Counter centred").toBeLessThanOrEqual(3);
  }
  expect(card.right, "the row inside the phone").toBeLessThanOrEqual(document.documentElement.clientWidth);
}
