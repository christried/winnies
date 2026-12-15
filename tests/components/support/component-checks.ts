import { waitFor, within } from "@testing-library/dom";
import { userEvent } from "@testing-library/user-event";
// Helpers for the component tests (#307), and the stories' play functions until #818. Like the motion helpers, they
// take control of the motion preference themselves, so a test runs the same in every variant.
import { expect } from "vitest";
import { haloOf } from "../../support/halo";
import { animations, frames, withMotion } from "./motion-play";
import { realPointer } from "./real-pointer";
import { colourOf } from "./ui-kit";

/**
 * Runs an interaction under reduced motion and expects the component to have started nothing: no animation in the
 * document (CSS transitions included), and an empty particle layer when the story has one.
 *
 * A story calls it before any full-motion step: a finished `fill: "forwards"` animation stays in
 * `document.getAnimations()` until it is cancelled, so an earlier full-motion step would fail this check for the wrong
 * reason.
 *
 * @param interact what the component's user does: a hover, a click, a key press
 * @returns when the interaction has run, three frames have passed and the preference is back
 */
export function expectQuietAfter(interact: () => Promise<void> | void): Promise<void> {
  return withMotion("reduce", async () => {
    await interact();
    await frames(3);
    expect(animations()).toHaveLength(0);
    const layer = document.querySelector("[data-particle-layer]");
    if (layer)
      expect(layer.children).toHaveLength(0);
  });
}

/** Waits for every animation that ends (a CSS transition, a release jelly), so a picture or a read never catches one halfway. */
export async function settled() {
  await frames();
  const ending = animations().filter(a => a.effect?.getComputedTiming().iterations !== Infinity);
  await Promise.all(ending.map(a => a.finished.catch(() => undefined)));
  await frames();
}

/**
 * Opens a menu with its trigger, as a person does, and waits for its entrance (R04) to end.
 *
 * @param trigger the menu's trigger
 * @param name the menu's name: the trigger's `aria-label` unless the menu is named otherwise (a button with a visible label has none)
 * @returns the open menu
 */
export async function openMenu(trigger: HTMLElement, name: string = trigger.getAttribute("aria-label")!) {
  await userEvent.click(trigger);
  const menu = await within(document.body).findByRole("menu", { name });
  await settled();
  return menu;
}

/**
 * Stops every spinner at its first frame. The spin loop never ends, so a busy button would end its story at any
 * angle: the story ends on the icon, the plays check that it turns. A spinner is the icon of
 * anything that says `aria-busy`: a busy button or link.
 */
export function freezeSpinners(canvasElement: HTMLElement) {
  for (const svg of canvasElement.querySelectorAll("[aria-busy='true'] svg")) {
    for (const a of svg.getAnimations()) {
      a.pause();
      a.currentTime = 0;
    }
  }
}

/**
 * Leaves the page at its rest: nothing focused, every spinner still, no animation half-run, and the page painted
 * from scratch, not on top of what the interaction left.
 */
export async function finish(canvasElement: HTMLElement) {
  (document.activeElement as HTMLElement | null)?.blur();
  freezeSpinners(canvasElement);
  await settled();
  document.body.style.visibility = "hidden";
  await frames();
  document.body.style.visibility = "";
  await frames();
}

/**
 * Moves the runner's real mouse out of the way. It stays where the last story left it, and over a control it would draw
 * the hover ring: which story ran before would decide how this one ends.
 */
export async function parkPointer() {
  const pointer = await realPointer();
  await pointer?.unhover(document.body);
}

/**
 * Paints the canvas again from scratch while the focus stays where it is. The ring is drawn over a page that was already
 * painted, and on some runners the anti-aliased edge pixels of that increment differ from a fresh paint. Promoting the
 * canvas to its own layer and back makes the browser raster it anew. `finish()` of the shared checks does it by hiding
 * the body, which would also drop the focus; the ring is what this story ends on.
 *
 * @param canvasElement the story's canvas
 */
export async function repaint(canvasElement: HTMLElement) {
  canvasElement.style.willChange = "opacity";
  await frames();
  canvasElement.style.willChange = "";
  await frames();
}

/**
 * Waits until a `UiPopover`'s panel is gone and checks that its trigger says so.
 *
 * @param trigger the popover's trigger
 * @param panel finds the panel, null once it is closed
 */
export async function expectPopoverClosed(trigger: HTMLElement, panel: () => HTMLElement | null): Promise<void> {
  await waitFor(() => expect(panel()).toBeNull());
  expect(trigger).toHaveAttribute("aria-expanded", "false");
}

/**
 * Puts a clipboard in place of the browser’s for the time of `run`, and the browser’s back after.
 *
 * @param clipboard the stand-in, or `undefined` for a browser that has none
 * @param run what happens meanwhile
 */
export async function withClipboard(clipboard: unknown, run: () => Promise<void>) {
  Object.defineProperty(navigator, "clipboard", { value: clipboard, configurable: true });
  try {
    await run();
  }
  finally {
    delete (navigator as { clipboard?: unknown }).clipboard;
  }
}

/**
 * Opens a dialog that asks for a name (Create Winnie, Play this myself!, Duplicate) with its trigger, and waits for the
 * focus in its name field.
 * @param canvasElement the story's canvas
 * @param trigger the button that opens it
 * @param title the dialog's name
 * @param field the name field's label
 * @returns the dialog
 */
export async function openNameDialog(canvasElement: HTMLElement, trigger: HTMLElement, title: string, field: string) {
  await userEvent.click(trigger);
  const dialog = await within(canvasElement).findByRole("dialog", { name: title });
  await waitFor(() => expect(within(dialog).getByRole("textbox", { name: field })).toHaveFocus());
  return dialog;
}

/**
 * Waits until the story's dialog is closed and the focus is back on the button that opened it.
 * @param canvasElement the story's canvas
 * @param triggerOf finds the button that opened it, once the dialog is gone (an open dialog can hold a button of the
 * same name)
 */
export async function expectDialogClosed(canvasElement: HTMLElement, triggerOf: (canvasElement: HTMLElement) => HTMLElement) {
  await waitFor(() => expect(within(canvasElement).queryByRole("dialog")).toBeNull());
  expect(triggerOf(canvasElement)).toHaveFocus();
}

/**
 * The most that any scroll area inside an open popover overflowed its box, in px, on any frame while `open` ran and the
 * motion played out. More than 0 is a scrollbar drawn for those frames: the flash of #570.
 *
 * @param open opens the popover, as a person does
 * @returns the largest overflow seen, 0 when no scroll area overflowed
 */
export async function overflowWhileOpening(open: () => Promise<void>): Promise<number> {
  let most = 0;
  let sampling = true;
  const sample = () => {
    for (const el of document.querySelectorAll<HTMLElement>(":popover-open, :popover-open *")) {
      const { overflowY } = getComputedStyle(el);
      if (overflowY === "auto" || overflowY === "scroll")
        most = Math.max(most, el.scrollHeight - el.clientHeight);
    }
    if (sampling)
      requestAnimationFrame(sample);
  };
  requestAnimationFrame(sample);
  try {
    await open();
    await settled();
  }
  finally {
    sampling = false;
  }
  return most;
}

/**
 * Expects a focused control to show Halo (#697): a 3 px ring of `--focus-ring` with its 3 px gap filled by `--focus-halo`,
 * the same gap at the top and the sides, and at the bottom at least as much: there the ring takes the lip in.
 *
 * @param el the control, focused by the keyboard or wearing `is-focus`
 */
export function expectHalo(el: Element) {
  const halo = haloOf(el);
  expect(halo, "a focused control shows Halo").not.toBeNull();
  expect(halo!.ring).toBe(colourOf("--focus-ring"));
  expect(halo!.halo).toBe(colourOf("--focus-halo"));
  expect(halo!.width).toBe(3);
  expect(halo!.gap).toBe(3);
  expect(halo!.reach.top).toBe(6);
  expect(halo!.reach.left).toBe(6);
  expect(halo!.reach.right).toBe(6);
  expect(halo!.reach.bottom).toBeGreaterThanOrEqual(6);
}

/**
 * Expects a focused control's Halo to be seen whole: no box round it that cuts its content off (`overflow: hidden` or
 * `clip`) cuts into the ring, its lip side included. A scroll area brings a ring into view as it scrolls.
 *
 * @param el the focused control
 */
export function expectHaloUnclipped(el: Element) {
  const halo = haloOf(el)!;
  const box = el.getBoundingClientRect();
  const ring = {
    top: box.top - halo.reach.top,
    right: box.right + halo.reach.right,
    bottom: box.bottom + halo.reach.bottom,
    left: box.left - halo.reach.left,
  };
  for (let parent = el.parentElement; parent; parent = parent.parentElement) {
    const style = getComputedStyle(parent);
    if (![style.overflowX, style.overflowY].some(overflow => overflow === "hidden" || overflow === "clip"))
      continue;
    const clip = parent.getBoundingClientRect();
    expect(ring.top, "the ring's top is not clipped").toBeGreaterThanOrEqual(clip.top);
    expect(ring.right, "the ring's right side is not clipped").toBeLessThanOrEqual(clip.right);
    expect(ring.bottom, "the ring's bottom is not clipped").toBeLessThanOrEqual(clip.bottom);
    expect(ring.left, "the ring's left side is not clipped").toBeGreaterThanOrEqual(clip.left);
  }
}
