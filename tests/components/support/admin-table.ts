// The admin panel's tables (#584, #586) in a test: what every list of the panel has to hold to, whatever its width.
import { expect } from "vitest";
import { settled } from "./component-checks";

/**
 * Expects nothing to stick out of the card sideways: the page does not scroll, and the card holds its table.
 *
 * @param canvasElement the part's container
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

/**
 * Expects a name to stand out as the panel's names do (spec #808 stories 11, 35 and 38, #834): in the Look's accent ink
 * and display font.
 *
 * @param name the element that holds the name
 */
export function expectHighlightedName(name: Element) {
  const probe = document.createElement("span");
  probe.style.color = "var(--color-text-accent)";
  probe.style.fontFamily = "var(--font-display)";
  name.parentElement!.append(probe);
  const want = getComputedStyle(probe);
  const [color, font] = [want.color, want.fontFamily];
  probe.remove();
  const style = getComputedStyle(name);
  expect(style.color, name.textContent ?? "").toBe(color);
  expect(style.fontFamily, name.textContent ?? "").toBe(font);
}
