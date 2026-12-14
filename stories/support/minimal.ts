import type { Look } from "../../shared/constants";
import { expect } from "storybook/test";

// A story in Minimal (spec #653, #717): its `look:minimal` tag lets the Minimal variants of the story run take it
// (`.storybook/story-variants.ts`), and its `look` global draws it in Minimal in every variant, so a Kawaii variant checks
// it too. Kawaii's own stories stay untagged. The tag is written out in each story, `tags: ["look:minimal"]`: Storybook
// reads tags from the source, so one spread from here would not count.

/** The globals of a story in Minimal. */
export const MINIMAL_GLOBALS: { look: Look } = { look: "minimal" };

/**
 * Checks that the story is drawn in Minimal and that none of Kawaii's drawings is rendered: no Winniebert, no Face.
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
