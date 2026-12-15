import { waitFor, within } from "@testing-library/dom";
import { userEvent } from "@testing-library/user-event";
// What a control's tooltip shows (#510): its words on hover and on keyboard focus, and whether a screen reader hears them
// as the control's description. The bubble is the trigger's next sibling (`UiTooltip` never teleports it).
import { expect } from "vitest";

/** P, the popover beside the trigger, or null when the tooltip is off. */
export function tooltipOf(trigger: HTMLElement) {
  const next = trigger.nextElementSibling as HTMLElement | null;
  return next?.matches("[data-tooltip]")
    ? next
    : null;
}

/** Shown means the popover is open and its bubble has a box. */
export function isShown(trigger: HTMLElement) {
  const popover = tooltipOf(trigger);
  const bubble = popover?.querySelector<HTMLElement>("[data-bubble]");
  if (!popover || !bubble)
    return false;
  const box = bubble.getBoundingClientRect();
  return popover.matches(":popover-open") && box.width > 0 && box.height > 0;
}

/** Whether the tooltip shows at all here: under the Broadcast Dialect only one marked `inBroadcast` does (#510, #498). */
function showsHere(trigger: HTMLElement) {
  return document.body.getAttribute("data-dialect") !== "broadcast" || !!tooltipOf(trigger)?.hasAttribute("data-in-broadcast");
}

/**
 * Waits until the tooltip shows. Under the Broadcast Dialect a tooltip that has no `inBroadcast` never shows, so there it
 * checks that the tooltip stays hidden: one test then passes in every variant.
 * @param trigger the control
 */
export async function expectShown(trigger: HTMLElement) {
  if (!showsHere(trigger))
    return expectStaysHidden(trigger);
  await waitFor(() => expect(isShown(trigger)).toBe(true), { timeout: 2000 });
}
/** Waits until the tooltip is hidden. */
export const expectHidden = (trigger: HTMLElement) => waitFor(() => expect(isShown(trigger)).toBe(false), { timeout: 2000 });

/**
 * Under the Broadcast Dialect no tooltip shows (the Overlay has no pointer, #510): longer than the tooltip's delay, the
 * bubble stays hidden.
 * @param trigger the control
 */
async function expectStaysHidden(trigger: HTMLElement) {
  await new Promise(resolve => setTimeout(resolve, 600));
  expect(isShown(trigger)).toBe(false);
}

/**
 * Checks a control's tooltip: its words, how it is wired for a screen reader, and that a resting mouse and the keyboard's
 * focus both bring it up; under the Broadcast Dialect, that neither does unless the tooltip is `inBroadcast`. Tabs from where the focus is until the trigger
 * has it, so the focus is keyboard-driven.
 * @param trigger the control
 * @param text what the bubble says
 * @param describes whether the bubble is the control's description; otherwise it is hidden from a screen reader
 */
export async function expectTooltip(trigger: HTMLElement, text: string, describes: boolean) {
  const popover = tooltipOf(trigger);
  expect(popover).not.toBeNull();
  expect(popover).toHaveTextContent(text);
  if (describes) {
    expect(trigger).toHaveAccessibleDescription(text);
    expect(popover).not.toHaveAttribute("aria-hidden");
  }
  else {
    expect(trigger).not.toHaveAccessibleDescription(text);
    expect(popover).toHaveAttribute("aria-hidden", "true");
  }

  await userEvent.hover(trigger);
  await expectShown(trigger);
  await userEvent.unhover(trigger);
  await expectHidden(trigger);

  for (let i = 0; i < 20 && document.activeElement !== trigger; i++)
    await userEvent.tab();
  expect(trigger).toHaveFocus();
  await expectShown(trigger);
  trigger.blur();
  await expectHidden(trigger);
}

/**
 * Checks that a control shows no tooltip: none on hover.
 * @param trigger the control
 */
export async function expectNoTooltip(trigger: HTMLElement) {
  expect(tooltipOf(trigger)).toBeNull();
  await userEvent.hover(trigger);
  await new Promise(resolve => setTimeout(resolve, 600));
  expect(document.querySelector("[role=tooltip]:popover-open")).toBeNull();
  await userEvent.unhover(trigger);
}

/**
 * A tap on a touch screen: down and up of a finger, which a phone follows with a click.
 * @param target what the finger touches
 */
export async function tap(target: Element) {
  await userEvent.pointer([
    { keys: "[TouchA]", target },
  ]);
}

/**
 * Checks an explanation behind the kit's info popover (spec #629, #796): the button is described by it, the page does not
 * show it until it is opened, and a resting mouse and a tap each open it; a second tap closes it.
 * @param button the info popover's button
 * @param text the explanation
 */
export async function expectInfoPopover(button: HTMLElement, text: string) {
  // In view, as what a person points at or taps is: a tap's focus would scroll a cut-off button into view, and any scroll
  // closes a bubble (`UiTooltip`), so the check would race the scroll.
  button.scrollIntoView({ block: "center" });
  await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  expect(button).toHaveAccessibleDescription(text);
  expect(isShown(button)).toBe(false);
  expect(within(tooltipOf(button)!).getByText(text)).not.toBeVisible();

  await userEvent.hover(button);
  await expectShown(button);
  await userEvent.unhover(button);
  await expectHidden(button);

  await tap(button);
  await expectShown(button);
  await tap(button);
  await expectHidden(button);
}

/**
 * A text as the page draws it, never its copy in a bubble: while `UiCutText` cuts a text, its tooltip holds the text
 * whole as well (#823), so a plain `getByText` would find it twice.
 * @param container where the text is
 * @param text the text
 * @returns the element that draws it
 */
export const drawnText = (container: HTMLElement, text: string) => within(container).getByText(text, { ignore: "script, style, [data-tooltip] *" });
