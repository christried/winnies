import type { Look } from "../../../shared/constants";
import { expect } from "vitest";

// A part in Minimal (spec #653, #717): its `look:minimal` tag lets the Minimal variants take its test (`./variants.ts`),
// and its `look` global draws it in Minimal in every variant, so a Kawaii variant checks it too:
// `describe(…, { tags: ["look:minimal"] })` and `mount(part, { globals: MINIMAL_GLOBALS })`. Kawaii's own tests stay
// untagged.

/** The globals of a part in Minimal. */
export const MINIMAL_GLOBALS: { look: Look } = { look: "minimal" };

/**
 * Checks that the part is drawn in Minimal and that none of Kawaii's drawings is rendered: no Winniebert, no Face.
 * @param scope where to look; the document's body by default, which holds an open dialog too
 */
export function expectMinimal(scope: HTMLElement = document.body) {
  expect(document.documentElement).toHaveAttribute("data-look", "minimal");
  expect(scope.querySelectorAll("[data-winniebert]"), "Winniebert is rendered").toHaveLength(0);
  expect(scope.querySelectorAll("[data-face]"), "a Face is rendered").toHaveLength(0);
}

/**
 * The marks in the rows' Face slots, by the state they mark ("" for an empty slot).
 * @param scope the list or the canvas
 * @returns one entry per row, in order
 */
export function stateMarksOf(scope: HTMLElement): string[] {
  return [
    ...scope.querySelectorAll<HTMLElement>("[data-state-mark]"),
  ].map(mark => mark.dataset.state ?? "");
}

/**
 * Checks that a part shows no state pill or status chip, and that its timer still says the state to a screen reader
 * (spec #806, #820): the timer alone tells the state.
 * @param scope a Winnie card (`[data-hero]`) or a Challenge's row
 * @param state the state's spoken word, as the timer says it ("running", "won"); no shown word reads it
 */
export function expectStateSpokenNotShown(scope: HTMLElement, state: string) {
  const shown = [
    ...scope.querySelectorAll<HTMLElement>("*"),
  ].filter(el => !el.querySelector("[role=timer]") && !el.closest("[role=timer]") && el.checkVisibility()).filter(el => el.matches("[data-state]:not([data-state-mark])") || el.textContent.trim().toLowerCase() === state.toLowerCase()).map(el => el.textContent.trim()).filter(text => text !== "");
  expect(shown, "a state pill or chip shows").toEqual([]);
  const timers = [
    ...scope.querySelectorAll<HTMLElement>("[role=timer]"),
  ].map(timer => timer.textContent.trim());
  expect(timers.some(text => text.endsWith(`, ${state}`)), `no timer says "${state}": ${timers.join(" | ")}`).toBe(true);
}
