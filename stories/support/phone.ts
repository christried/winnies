import { expect, waitFor, within } from "storybook/test";
import { t } from "./words";

// A story on a phone (#673, spec #165): the story runner's `phone` viewport, 390 × 844 (`.storybook/vitest.setup.ts`),
// and the checks phone stories make of the layout the hand-off draws there: the page's width, a Challenge row's lines,
// and the phone's sheet, which a menu, a popover and a dialog given `sheet` (D36) open as below 640px.

/** The story parameters of a phone: the 390 × 844 viewport, also in Storybook's own toolbar. */
export const PHONE = {
  viewport: {
    options: {
      phone: {
        name: "Phone",
        styles: { width: "390px", height: "844px" },
      },
    },
    defaultViewport: "phone",
  },
};

/** Checks that the story renders at the phone's width and the page never scrolls sideways. */
export function expectPhoneWidth() {
  const root = document.documentElement;
  expect(root.clientWidth, "the phone's width").toBe(390);
  expect(root.scrollWidth, "the page scrolls sideways").toBeLessThanOrEqual(root.clientWidth);
}

/**
 * Checks that a menu, a popover or a dialog opened as the phone's sheet: docked to the bottom edge at the full width.
 * @param part the menu, or the popover's panel, inside the sheet; or the dialog, which is the sheet and holds its card
 * @returns the sheet's card
 */
export async function expectDockedSheet(part: HTMLElement): Promise<HTMLElement> {
  const card = part.closest<HTMLElement>("[data-sheet]") ?? part.querySelector<HTMLElement>("[data-sheet]");
  expect(card, "a sheet").not.toBeNull();
  const root = document.documentElement;
  // Its offsets, which the slide and a jelly do not move. Each is rounded on its own, so a card of a fractional height
  // (Minimal's Lexend lines, #719) can sum to a pixel past the edge.
  await waitFor(() => expect(Math.abs(card!.offsetTop + card!.offsetHeight - root.clientHeight), "docked to the bottom edge").toBeLessThanOrEqual(1));
  expect(card!.offsetLeft).toBe(0);
  expect(card!.offsetWidth).toBe(root.clientWidth);
  return card!;
}

/**
 * Checks that the open dialog is the phone's sheet (`UiModal` given `sheet`): docked as every sheet is, with its grabber
 * and its 44px close at the header's right.
 * @param dialog the open dialog
 * @returns the sheet's card
 */
export async function expectSheet(dialog: HTMLElement) {
  const card = await expectDockedSheet(dialog);
  expect(dialog.querySelector("[data-sheet-grabber]")).not.toBeNull();
  const close = within(dialog).getByRole("button", {
    name: t("common.close"),
  });
  expect(close.offsetWidth).toBe(44);
  expect(close.getBoundingClientRect().right).toBeLessThanOrEqual(390);
  expect(close.getBoundingClientRect().top - card.getBoundingClientRect().top).toBeLessThan(40);
  return card;
}

/**
 * Checks that the sheet's actions stand one under the other at full width, in the order given: the confirm comes last,
 * nearest the thumb.
 * @param card the sheet's card
 * @param buttons the actions, top to bottom
 */
export function expectStackedActions(card: HTMLElement, buttons: HTMLElement[]) {
  const width = card.getBoundingClientRect().width;
  for (const button of buttons)
    expect(button.getBoundingClientRect().width).toBeGreaterThan(width - 40);
  for (let i = 1; i < buttons.length; i++)
    expect(buttons[i]!.getBoundingClientRect().top).toBeGreaterThan(buttons[i - 1]!.getBoundingClientRect().bottom);
}

/**
 * Checks that a held confirm has the phone's hold line under it.
 * @param dialog the open dialog
 * @param confirm the held confirm
 */
export function expectHoldLine(dialog: HTMLElement, confirm: HTMLElement) {
  const line = within(dialog).getByText(t("ui.hold.line"));
  expect(line).toBeVisible();
  expect(line.getBoundingClientRect().top).toBeGreaterThanOrEqual(confirm.getBoundingClientRect().bottom);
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
