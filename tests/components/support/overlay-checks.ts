import { waitFor } from "@testing-library/dom";
// What the Overlay's component tests (`tests/components/overlay/`) check and do alike.
import { expect } from "vitest";
import { PAGE_DOTS } from "../../support/overlay-parts";
import { finish, parkPointer } from "./component-checks";
import { holdStill } from "./winniebert-picture";

/**
 * The card on the page, light, at rest in its corner, top left (spec #807, #826): its pose (#169) is gone once the
 * surface is ready.
 * @param canvasElement the part's container
 * @returns the card that entered
 */
export async function restingCard(canvasElement: HTMLElement) {
  const card = await enteredCard(canvasElement);
  const box = canvasElement.querySelector<HTMLElement>("[data-overlay-card]")!.getBoundingClientRect();
  expect(box.width).toBe(660);
  expect(box.left).toBe(48);
  expect(box.top).toBe(48);
  return card;
}

/**
 * The card on the page, light, once it has entered, at whatever width and size the Owner's Overlay settings give it (#690).
 * @param canvasElement the part's container
 * @returns the card that entered
 */
export async function enteredCard(canvasElement: HTMLElement) {
  expect(document.documentElement.dataset.theme).toBe("light");
  const card = canvasElement.querySelector<HTMLElement>("[data-pose=\"card-enter\"]")!;
  await waitFor(() => expect(getComputedStyle(card).animationName).toBe("none"));
  // B07 has landed: the bouncy entrance, or under reduced motion its calm fade.
  await Promise.all(card.getAnimations().map(a => a.finished));
  return card;
}

/**
 * Leaves the frame as its picture should find it.
 * @param canvasElement the part's container
 */
export async function picture(canvasElement: HTMLElement) {
  await parkPointer();
  holdStill(canvasElement);
  await finish(canvasElement);
}

/**
 * The names of the rows on show.
 * @param canvasElement the part's container
 * @returns each row's game
 */
export function gamesOnShow(canvasElement: HTMLElement): string[] {
  // Without the words a screen reader hears after the game (", Running", ", Won", ", Pinned").
  return [
    ...canvasElement.querySelectorAll<HTMLElement>("[data-row] [data-game]"),
  ].map(g => g.textContent!.trim().replace(/(?:, (?:Running|Won|Pinned))+$/, ""));
}

/**
 * The page dots, and which of them is the page on show.
 * @param canvasElement the part's container
 * @returns the dots and the index of the active one
 */
export function dots(canvasElement: HTMLElement) {
  const all = [
    ...canvasElement.querySelectorAll<HTMLElement>(PAGE_DOTS),
  ];
  return {
    count: all.length,
    active: all.findIndex(d => d.hasAttribute("data-dot-active")),
  };
}
