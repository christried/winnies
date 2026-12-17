// The admin panel's tables (#584, #586) in a test: what every list of the panel has to hold to, whatever its width.
import { expect } from "vitest";
import { settled } from "./component-checks";
import { colourOf } from "./ui-kit";

/**
 * From this card width on, a desktop window's less the layout's 16px on each side, no table of the panel scrolls sideways
 * (spec #849 stories 21 to 24, #857).
 */
const DESKTOP_CARD_WIDTH = 1280 - 2 * 16;

/**
 * Expects nothing to stick out of the card sideways: the page does not scroll, and the card holds its table. On a page as
 * wide as a desktop window, no table scrolls sideways inside its card either (#857); below it, one may.
 *
 * @param canvasElement the part's container
 */
export async function expectInsideTheLayout(canvasElement: HTMLElement) {
  await document.fonts.ready;
  await settled();
  const root = document.documentElement;
  expect(root.scrollWidth, "the page scrolls sideways").toBeLessThanOrEqual(root.clientWidth);
  const card = canvasElement.querySelector("section")!.getBoundingClientRect();
  for (const scroller of canvasElement.querySelectorAll("[data-admin-scroll]")) {
    if (scroller.closest("section")!.getBoundingClientRect().width >= DESKTOP_CARD_WIDTH)
      expect(scroller.scrollWidth, "a table scrolls sideways").toBeLessThanOrEqual(scroller.clientWidth);
  }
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

/** The button variants the panel's answers wear (spec #849 story 25, #857), by the tokens they fill with. */
const ANSWER_TOKENS = {
  won: { background: "--color-won", ink: "--color-on-accent" },
  danger: { background: "--color-danger-surface", ink: "--color-danger-text" },
} as const;

/**
 * Expects an answer's button in the app's green or red: Approve and Counts the button's `won` variant, Reject and
 * Doesn't count its `danger` variant (spec #849 story 25, #857).
 *
 * @param button the button
 * @param variant the variant it wears
 */
export function expectAnswerColours(button: HTMLElement, variant: keyof typeof ANSWER_TOKENS) {
  const { background, ink } = ANSWER_TOKENS[variant];
  const style = getComputedStyle(button);
  expect(style.backgroundColor, `${button.textContent?.trim()}'s fill`).toBe(colourOf(background, "backgroundColor"));
  expect(style.color, `${button.textContent?.trim()}'s ink`).toBe(colourOf(ink));
}
