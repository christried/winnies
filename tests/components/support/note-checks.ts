import { waitFor } from "@testing-library/dom";
// Helpers for the play functions of the note button's stories (#581, #582): the UI kit's and the Shared View's.
import { expect } from "vitest";
import { settled } from "./component-checks";

/**
 * The open note popover, if any.
 * @returns its panel, or null
 */
export const notePopover = () => document.querySelector<HTMLElement>("[data-note-popover]");

/**
 * Waits for the note to show and its entrance to end.
 * @returns the popover
 */
export async function noteShown() {
  const note = await waitFor(() => {
    const el = notePopover();
    expect(el).not.toBeNull();
    return el!;
  });
  await settled();
  return note;
}

/** Waits for the note to be gone. */
export async function noteGone() {
  await waitFor(() => expect(notePopover()).toBeNull());
}
