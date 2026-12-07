// The admin panel's tables (#584, #586) in a story: what every list of the panel has to hold to, whatever its width.
import { expect } from "storybook/test";
import { settled } from "./component-checks";

/**
 * Expects nothing to stick out of the card sideways: the page does not scroll, and the card holds its table.
 *
 * @param canvasElement the story's canvas
 */
export async function expectInsideTheLayout(canvasElement: HTMLElement) {
  await document.fonts.ready;
  await settled();
  const root = document.documentElement;
  expect(root.scrollWidth, "the page scrolls sideways").toBeLessThanOrEqual(root.clientWidth);
  const card = canvasElement.querySelector("section")!.getBoundingClientRect();
  for (const cell of canvasElement.querySelectorAll("th, td")) {
    const box = cell.getBoundingClientRect();
    // A cell may be scrolled out of sight inside the table's own scroll container, never drawn over the card's edge.
    const scroller = cell.closest("[data-admin-scroll]")!.getBoundingClientRect();
    expect(scroller.left).toBeGreaterThanOrEqual(card.left);
    expect(scroller.right).toBeLessThanOrEqual(card.right);
    expect(box.height).toBeGreaterThan(0);
  }
}
