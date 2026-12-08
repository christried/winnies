// A part of the Profile (#612, spec #602) in a story: what each of its lists has to hold to, whatever its width.
import { expect } from "storybook/test";

/**
 * Expects the page not to scroll sideways and every row of the part inside it, none of them cut.
 *
 * @param canvasElement the story's canvas
 * @param rowSelector the selector of the part's rows, such as `[data-account]`
 * @param labelOf how a failed expectation names a row
 */
export async function expectRowsInside(canvasElement: HTMLElement, rowSelector: string, labelOf: (row: HTMLElement) => string | undefined) {
  await document.fonts.ready;
  const root = document.documentElement;
  expect(root.scrollWidth, "the page scrolls sideways").toBeLessThanOrEqual(root.clientWidth);
  const part = canvasElement.querySelector<HTMLElement>("[data-profile-part]")!.getBoundingClientRect();
  for (const row of canvasElement.querySelectorAll<HTMLElement>(rowSelector)) {
    const box = row.getBoundingClientRect();
    const label = labelOf(row);
    expect(box.left, `${label} starts inside`).toBeGreaterThanOrEqual(part.left);
    expect(box.right, `${label} ends inside`).toBeLessThanOrEqual(part.right);
    expect(row.scrollWidth, `${label} is cut`).toBeLessThanOrEqual(row.clientWidth);
  }
}
