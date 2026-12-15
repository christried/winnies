import { waitFor, within } from "@testing-library/dom";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { h } from "vue";
import LiveRegion from "../../../app/components/live-region.vue";
import UiButton from "../../../app/components/ui/button.vue";
import UiNoteButton from "../../../app/components/ui/note-button.vue";
import { NOTE_PREVIEW_DELAY_MS } from "../../../app/utils/note-button";
import { finish, parkPointer } from "../support/component-checks";
import { mount } from "../support/mount";
import { noteGone as gone, notePopover as popoverOf, noteShown as shown } from "../support/note-checks";
import { page } from "../support/ui-kit";

const NOTE = "Pantheon of Hallownest counts.\nNo charm swaps between bosses.";
const LONG_NOTE = "Every boss on Radiant.\nCharms: Unbreakable Strength, Quick Slash, Mark of Pride.\n"
  + "Chat picks the next boss: Supercalifragilisticexpialidocious_and_some_more_letters_without_a_space";
// Its own words, so the live region cannot be saying them from an earlier test.
const KEYBOARD_NOTE = "Steel Soul only.\nNo charm swaps between bosses.";
const MARKUP = "<b>not bold</b> [not a link](https://example.com)";

/**
 * A page with a note button beside a game name, a button after it to press outside, and the page's live region.
 * @param title the page's heading
 * @param note the note
 * @returns the render function
 */
function notePage(title: string, note: string) {
  return () => page(title, h("div", { style: "display:flex;flex-direction:column;align-items:flex-start;gap:24px;min-height:320px;max-width:720px" }, [
    h("div", { style: "display:flex;align-items:center;gap:8px;font:400 19px/1.45 var(--font-display)" }, [
      h("span", "Hollow Knight"),
      h(UiNoteButton, { note, label: `Note: ${note}` }),
    ]),
    h(UiButton, {}, () => "Elsewhere"),
    h(LiveRegion),
  ]));
}

const buttonOf = (canvasElement: HTMLElement) => within(canvasElement).getByRole("button", { name: /^Note: / });
const regionOf = (canvasElement: HTMLElement) => canvasElement.querySelector<HTMLElement>("[data-live-region]")!;

/**
 * Waits until the page's live region says the note.
 * @param canvasElement the part's container
 * @param note the note it says
 */
async function announced(canvasElement: HTMLElement, note: string) {
  await waitFor(() => expect(regionOf(canvasElement).textContent?.trim()).toBe(note));
}

describe("UI/Note button", () => {
  it("preview", async () => {
    const canvasElement = await mount(notePage("A note's preview", NOTE), {
      motion: {},
    });
    const button = buttonOf(canvasElement);
    expect(button).toHaveAccessibleName(`Note: ${NOTE}`);
    expect(button).toHaveAttribute("aria-expanded", "false");

    // A resting mouse: nothing before the delay, the note after it, with its line break kept.
    await userEvent.hover(button);
    await new Promise(resolve => setTimeout(resolve, NOTE_PREVIEW_DELAY_MS / 2));
    expect(popoverOf()).toBeNull();
    const note = await shown();
    expect(note).toHaveAttribute("role", "note");
    expect(note.textContent).toBe(NOTE);
    expect(getComputedStyle(note).whiteSpace).toBe("pre-line");
    expect(button).toHaveAttribute("aria-expanded", "true");
    expect(button).toHaveAttribute("aria-controls", note.parentElement!.id);
    // The preview says the note.
    await announced(canvasElement, NOTE);

    // Leaving the button closes a preview.
    await userEvent.unhover(button);
    await gone();
    expect(button).toHaveAttribute("aria-expanded", "false");

    // Leaving before the delay shows nothing.
    await userEvent.hover(button);
    await userEvent.unhover(button);
    await new Promise(resolve => setTimeout(resolve, NOTE_PREVIEW_DELAY_MS * 2));
    expect(popoverOf()).toBeNull();

    // The picture: the preview open.
    await userEvent.hover(button);
    await shown();
    await finish(canvasElement);
  });

  it("pinned", async () => {
    const canvasElement = await mount(notePage("A pinned note", NOTE), {
      motion: {},
    });
    const canvas = within(canvasElement);
    const button = buttonOf(canvasElement);

    // A click pins it: leaving the button keeps it. A second click closes it.
    await userEvent.click(button);
    await shown();
    await userEvent.unhover(button);
    await parkPointer();
    expect(popoverOf()).not.toBeNull();
    await userEvent.click(button);
    await gone();
    expect(button).toHaveFocus();

    // A click on a previewed note pins it.
    await userEvent.hover(button);
    await shown();
    await userEvent.click(button);
    await userEvent.unhover(button);
    await parkPointer();
    expect(popoverOf()).not.toBeNull();

    // Esc closes it with the focus back on the button.
    await userEvent.keyboard("{Escape}");
    await gone();
    expect(button).toHaveFocus();

    // A press outside closes it.
    await userEvent.click(button);
    await shown();
    await userEvent.click(canvas.getByRole("button", { name: "Elsewhere" }));
    await gone();

    // The picture: pinned.
    await userEvent.click(button);
    await shown();
    await parkPointer();
    await finish(canvasElement);
  });

  it("keyboard", async () => {
    const canvasElement = await mount(notePage("A note by the keyboard", KEYBOARD_NOTE), {
      motion: {},
    });
    const button = buttonOf(canvasElement);

    // Tab reaches the button; the focus alone opens nothing.
    await userEvent.tab();
    expect(button).toHaveFocus();
    await new Promise(resolve => setTimeout(resolve, NOTE_PREVIEW_DELAY_MS * 2));
    expect(popoverOf()).toBeNull();

    // Enter opens it and says the note, Esc closes it; Space opens it, Space closes it. The focus stays on the button.
    await userEvent.keyboard("{Enter}");
    await shown();
    await announced(canvasElement, KEYBOARD_NOTE);
    expect(button).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    await gone();
    expect(button).toHaveFocus();
    await userEvent.keyboard(" ");
    await shown();
    await userEvent.keyboard(" ");
    await gone();
    expect(button).toHaveFocus();

    await userEvent.keyboard("{Enter}");
    await shown();
    await finish(canvasElement);
  });

  it("long note", async () => {
    const canvasElement = await mount(notePage("A long note", LONG_NOTE), {
      motion: {},
    });
    await userEvent.click(buttonOf(canvasElement));
    const note = await shown();
    // Its lines stay, and the word without a space wraps inside the popover instead of running out of it.
    expect(note.textContent).toBe(LONG_NOTE);
    expect(note.scrollWidth).toBeLessThanOrEqual(note.clientWidth);
    expect(note.getBoundingClientRect().right).toBeLessThanOrEqual(document.documentElement.clientWidth);
    await parkPointer();
    await finish(canvasElement);
  });

  it("markup", async () => {
    const canvasElement = await mount(notePage("A note with markup", MARKUP), {
      motion: {},
    });
    await userEvent.click(buttonOf(canvasElement));
    const note = await shown();
    // What looks like markup is the text it is: no element, no link.
    expect(note.textContent).toBe(MARKUP);
    expect(note.children).toHaveLength(0);
    await parkPointer();
    await finish(canvasElement);
  });
});
