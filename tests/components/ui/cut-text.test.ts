import { waitFor } from "@testing-library/dom";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { h } from "vue";
import UiButton from "../../../app/components/ui/button.vue";
import UiCutText from "../../../app/components/ui/cut-text.vue";
import { finish, parkPointer } from "../support/component-checks";
import { withDialect } from "../support/motion-play";
import { mount } from "../support/mount";
import { expectPhoneWidth } from "../support/phone";
import { expectHidden, expectNoTooltip, expectShown, expectTooltip, isShown, tap } from "../support/tooltip";
import { card, page, sleep } from "../support/ui-kit";

// The kit's cut text (#823, spec #806 stories 20 to 22): a text that its box cuts with an ellipsis shows itself whole in
// the R2 tooltip, on a resting mouse, on the keyboard's focus and on a finger's long press, and only while it is cut. Every
// string is test copy, not product copy.

const LONG = "A text far too long for the line it stands on, which cuts it with an ellipsis";
const SHORT = "A short text";
const LONGER = `${LONG}, and then some more words, so that two lines of a narrow card cannot hold it all`;

/** The line of a cut text, by the `data-line` it was given. */
const lineOf = (canvasElement: HTMLElement, name: string) => canvasElement.querySelector<HTMLElement>(`[data-line="${name}"]`)!;

/** A finger's long press: a second and more, longer than any platform's long press, then the finger lifts. */
async function longPress(target: Element) {
  await userEvent.pointer({ keys: "[TouchA>]", target });
  await sleep(700);
  await userEvent.pointer({ keys: "[/TouchA]", target });
}

/** The page of the texts cut after two lines, and of one that wraps whole on a phone. */
function twoLineParts() {
  return page(
    "Cut text, two lines",
    card(
      "Two lines",
      240,
      h(UiCutText, {
        "text": LONGER,
        "lines": 2,
        "style": "line-height:20px",
        "data-line": "two",
      }),
      h(UiCutText, {
        "text": SHORT,
        "lines": 2,
        "style": "line-height:20px",
        "data-line": "two-short",
      }),
      h(UiCutText, {
        "text": LONG,
        "wrapOnPhone": true,
        "style": "line-height:20px;overflow-wrap:anywhere",
        "data-line": "wraps",
      }),
    ),
  );
}

/** The page with the two lines, a long and a short one, on a card of the given width. */
function twoLines(width: number) {
  return () => page(
    "Cut text",
    card(
      "One line",
      width,
      h(UiCutText, { "text": LONG, "data-line": "long" }),
      h(UiCutText, { "text": SHORT, "data-line": "short" }),
    ),
  );
}

describe("UI/Cut text", () => {
  it("a cut text shows itself whole on hover and on focus; a text that fits shows nothing", async () => {
    const canvasElement = await mount(twoLines(240), { motion: {} });
    const long = lineOf(canvasElement, "long");
    const short = lineOf(canvasElement, "short");

    // The text is whole in the page, cut by its box; a screen reader reads it all, so the bubble does not describe it.
    expect(long).toHaveTextContent(LONG);
    expect(getComputedStyle(long).textOverflow).toBe("ellipsis");
    expect(long.scrollWidth).toBeGreaterThan(long.clientWidth);
    // Under the Broadcast Dialect too: the Shared View speaks it, and a Viewer reads a cut text there.
    for (const dialect of [null, "broadcast"] as const) {
      await withDialect(dialect, async () => {
        await expectTooltip(long, LONG, false);
        expect(short).not.toHaveAttribute("tabindex");
        await expectNoTooltip(short);
      });
    }

    await parkPointer();
    await finish(canvasElement);
  });

  it("on a phone, a finger's long press shows a cut text whole until the next press; a tap or a text that fits shows nothing", async () => {
    const canvasElement = await mount(twoLines(320), { motion: {}, viewport: "phone" });
    expectPhoneWidth();
    const long = lineOf(canvasElement, "long");
    const short = lineOf(canvasElement, "short");
    expect(long.scrollWidth).toBeGreaterThan(long.clientWidth);
    const heading = canvasElement.querySelector("h1")!;

    await withDialect(null, async () => {
      // A tap is no long press: nothing shows.
      await tap(long);
      await sleep(700);
      expect(isShown(long)).toBe(false);

      // The bubble stays up once the finger has lifted, to be read, and the next press anywhere takes it away.
      await longPress(long);
      await expectShown(long);
      await sleep(700);
      expect(isShown(long)).toBe(true);
      await tap(heading);
      await expectHidden(long);

      await longPress(short);
      await sleep(200);
      expect(document.querySelector("[role=tooltip]:popover-open")).toBeNull();
    });

    await parkPointer();
    await finish(canvasElement);
  });

  it("inside a control, the control's keyboard focus shows a cut text whole; the text is no Tab stop, and a long press presses nothing", async () => {
    const onClick = vi.fn();
    const canvasElement = await mount(() => page(
      "Cut text in a control",
      card(
        "In a button",
        260,
        h(UiButton, { style: "max-width:100%", onClick }, () => h(UiCutText, { "text": LONG, "data-line": "in-button" })),
      ),
    ), { motion: {} });
    const line = lineOf(canvasElement, "in-button");
    const button = line.closest("button")!;
    const heading = canvasElement.querySelector("h1")!;
    await waitFor(() => expect(line.scrollWidth).toBeGreaterThan(line.clientWidth));
    // The control keeps the one Tab stop, and its name is the whole text.
    expect(line).not.toHaveAttribute("tabindex");
    expect(button).toHaveAccessibleName(LONG);

    await withDialect(null, async () => {
      await userEvent.hover(line);
      await expectShown(line);
      await userEvent.unhover(line);
      await expectHidden(line);

      for (let i = 0; i < 20 && document.activeElement !== button; i++)
        await userEvent.tab();
      expect(button).toHaveFocus();
      await expectShown(line);
      button.blur();
      await expectHidden(line);

      // A long press reads the text and leaves the control unpressed; a tap still presses it.
      await longPress(line);
      await expectShown(line);
      expect(onClick).not.toHaveBeenCalled();
      await tap(heading);
      await expectHidden(line);
      await tap(line);
      expect(onClick).toHaveBeenCalledOnce();
    });

    await parkPointer();
    await finish(canvasElement);
  });

  it("a text cut after two lines shows itself whole too, and so does one that wraps whole on a phone only", async () => {
    const canvasElement = await mount(twoLineParts, { motion: {} });
    const two = lineOf(canvasElement, "two");
    const wraps = lineOf(canvasElement, "wraps");
    await waitFor(() => expect(two.scrollHeight).toBeGreaterThan(two.clientHeight));
    expect(two.getBoundingClientRect().height).toBe(40);
    expect(wraps.getBoundingClientRect().height).toBe(20);

    await withDialect(null, async () => {
      await expectTooltip(two, LONGER, false);
      await expectNoTooltip(lineOf(canvasElement, "two-short"));
      await expectTooltip(wraps, LONG, false);
    });

    await parkPointer();
    await finish(canvasElement);
  });

  it("on a phone, a text that wraps whole there has no bubble; one cut after two lines has its long press", async () => {
    const canvasElement = await mount(twoLineParts, { motion: {}, viewport: "phone" });
    expectPhoneWidth();
    const two = lineOf(canvasElement, "two");
    const wraps = lineOf(canvasElement, "wraps");
    await waitFor(() => expect(two.scrollHeight).toBeGreaterThan(two.clientHeight));
    expect(wraps.getBoundingClientRect().height).toBeGreaterThan(40);

    await withDialect(null, async () => {
      await expectNoTooltip(wraps);
      expect(wraps).not.toHaveAttribute("tabindex");
      await longPress(two);
      await expectShown(two);
      await tap(canvasElement.querySelector("h1")!);
      await expectHidden(two);
    });

    await parkPointer();
    await finish(canvasElement);
  });
});
