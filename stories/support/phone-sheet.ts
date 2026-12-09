import { expect, waitFor, within } from "storybook/test";
import { t } from "./words";

// A dialog on a phone (spec #165, D36): below 640px `UiModal` given `sheet` opens as the phone's bottom sheet
// (`UiSheet`). The story runner's `phone` viewport is 390 × 844.

/** The story parameters of a phone: the 390 × 844 viewport. */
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

/**
 * Checks that the open dialog is the phone's sheet: docked to the bottom, as wide as the screen, with its grabber and
 * its 44px close at the header's right.
 * @param dialog the open dialog
 * @returns the sheet's card
 */
export async function expectSheet(dialog: HTMLElement) {
  const card = dialog.querySelector<HTMLElement>("[data-sheet]")!;
  expect(card).not.toBeNull();
  // Its offsets, which the slide and a jelly do not move.
  await waitFor(() => expect(card.offsetTop + card.offsetHeight).toBe(844));
  expect(card.offsetLeft).toBe(0);
  expect(card.offsetWidth).toBe(390);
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
