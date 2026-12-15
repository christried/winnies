/**
 * The stop a Tab press moves the focus to, inside a modal that traps it. The modal's tabbable elements are a list in
 * document order; the trap wraps at both ends, so the focus never reaches the page behind or the browser's own UI.
 *
 * @param count how many tabbable elements the modal holds
 * @param index where the active element is in that list, or -1 when it is not one (the dialog itself, `<body>`)
 * @param shift whether the press is Shift+Tab
 * @returns the index to focus, or -1 when there is nothing to focus
 */
export function nextFocusIndex(count: number, index: number, shift: boolean): number {
  if (count <= 0)
    return -1;
  if (index < 0) {
    return shift
      ? count - 1
      : 0;
  }
  return (index + (shift
    ? -1
    : 1) + count) % count;
}

/** What a Tab press can land on inside a trapped dialog. */
const TABBABLE = "a[href], button:not([disabled]), input:not([disabled]):not([type=hidden]), select:not([disabled]), "
  + "textarea:not([disabled]), [tabindex]:not([tabindex=\"-1\"])";

/**
 * The stops of a trapped dialog's card in document order: the tabbable elements that are rendered and visible, less
 * those taken out of the Tab order (`tabindex="-1"`), such as the radios of a group but the checked one (spec #698). A
 * modal's (`UiModal`) and a sheet's (`UiSheet`) close button is last in their DOM, so it is last here too.
 * @param root the card, or nothing before it is mounted
 * @returns the tabbable elements
 */
export function tabbablesIn(root: HTMLElement | null | undefined): HTMLElement[] {
  return [
    ...root?.querySelectorAll<HTMLElement>(TABBABLE) ?? [],
  ]
    .filter(el => el.tabIndex >= 0 && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== "hidden");
}

/**
 * Where a dialog's first focus goes when nothing asks for it: its first stop that is not a cut text's own (`UiCutText`,
 * #823). That stop is there for the keyboard to bring the text's bubble up, which a first focus would do unasked, and
 * the first Esc would then close the bubble instead of the dialog.
 * @param stops the dialog's Tab stops, in document order
 * @returns the stop to focus, or undefined when there is none
 */
export function firstStop(stops: readonly HTMLElement[]): HTMLElement | undefined {
  return stops.find(el => !el.hasAttribute("data-cut-text")) ?? stops[0];
}
