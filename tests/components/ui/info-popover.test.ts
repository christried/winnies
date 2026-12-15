import { within } from "@testing-library/dom";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { h } from "vue";
import UiInfoPopover from "../../../app/components/ui/info-popover.vue";
import { parkPointer } from "../support/component-checks";
import { mount } from "../support/mount";
import { expectHidden, expectShown, isShown, tap, tooltipOf } from "../support/tooltip";
import { colourOf, findButton, labelled, page } from "../support/ui-kit";

// The app's own UiInfoPopover (spec #629, #632): the info icon beside a field's label, whose explanation opens on a
// resting mouse, on the keyboard's focus and on a tap, and is the icon button's description for a screen reader. Every
// string is story copy, not product copy.

const LABEL = "About the story field";
const TEXT = "This is story copy: what the field next to the icon is for.";

describe("UI/Info popover", () => {
  it("closed", async () => {
    const canvasElement = await mount(() => page("Info popover", labelled("Info popover", h(UiInfoPopover, { label: LABEL, text: TEXT }))), {
      motion: {},
    });
    const button = await findButton(canvasElement, LABEL);
    // A labelled button, described by the explanation it opens.
    expect(button).toHaveAccessibleDescription(TEXT);
    expect(isShown(button)).toBe(false);
    // Larger than a field hint's 18px icon, and in the full text colour, not the muted one.
    const icon = button.querySelector("svg")!;
    expect(icon.getBoundingClientRect().width).toBeGreaterThan(18);
    expect(getComputedStyle(button).color).toBe(colourOf("--color-text"));
  });

  it("open", async () => {
    const canvasElement = await mount(() => page("Info popover", labelled("Info popover", h(UiInfoPopover, { label: LABEL, text: TEXT }))), {
      motion: {},
    });
    const button = await findButton(canvasElement, LABEL);
    expect(within(tooltipOf(button)!).getByText(TEXT)).toBeInTheDocument();

    // A resting mouse opens it, and leaving closes it.
    await userEvent.hover(button);
    await expectShown(button);
    await userEvent.unhover(button);
    await expectHidden(button);

    // The keyboard's focus opens it, and Esc closes it with the focus kept.
    for (let i = 0; i < 20 && document.activeElement !== button; i++)
      await userEvent.tab();
    expect(button).toHaveFocus();
    await expectShown(button);
    await userEvent.keyboard("{Escape}");
    await expectHidden(button);
    expect(button).toHaveFocus();
    button.blur();

    // A tap opens it, a second tap closes it, and a tap anywhere else closes it too.
    await tap(button);
    await expectShown(button);
    await tap(button);
    await expectHidden(button);
    await tap(button);
    await expectShown(button);
    await tap(canvasElement.querySelector("h1")!);
    await expectHidden(button);

    // A mouse click leaves it open: the pointer is still resting on the icon.
    await parkPointer();
    await userEvent.click(button);
    await expectShown(button);
    // The picture: the popover open.
  });
});
