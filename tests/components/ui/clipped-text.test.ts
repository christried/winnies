import { waitFor } from "@testing-library/dom";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { h } from "vue";
import UiButton from "../../../app/components/ui/button.vue";
import UiClippedText from "../../../app/components/ui/clipped-text.vue";
import { finish, parkPointer } from "../support/component-checks";
import { mount, VIEWPORTS } from "../support/mount";
import { expectHidden, expectNoTooltip, expectShown, isShown, tap, tooltipOf } from "../support/tooltip";
import { page, sleep } from "../support/ui-kit";

// The app's own UiClippedText (#823, spec #806 stories 20 to 22): a text the app cuts, on one line or two, shows in full
// in its tooltip on hover, on the keyboard's focus and on a long press, and only while it is cut. Every string is test
// copy, not product copy.

const LONG = "This is story copy that is far too long for the narrow box it sits in, so the line is cut";
const SHORT = "Fits";

/** A box narrower than the long text. */
const box = (...body: ReturnType<typeof h>[]) => h("div", { style: "width:180px" }, body);

/** The lines of the open bubble. */
const bubbleText = (line: HTMLElement) => tooltipOf(line)?.querySelector("[data-bubble]")?.textContent;

/**
 * A finger held on the element for longer than a long press, then lifted.
 * @param target what the finger is on
 */
async function longPress(target: Element) {
  await userEvent.pointer({ keys: "[TouchA>]", target });
  await sleep(700);
  await userEvent.pointer({ keys: "[/TouchA]", target });
}

/**
 * A finger on the element, as the browser reports it, with no click to follow: put down, or taken to scroll.
 * @param target what the finger is on
 * @param type the pointer event
 */
function touch(target: Element, type: "pointerdown" | "pointercancel") {
  target.dispatchEvent(new PointerEvent(type, {
    pointerType: "touch",
    isPrimary: true,
    bubbles: true,
    cancelable: true,
  }));
}

/**
 * The browser's context menu on the element, which a held finger opens on Android.
 * @param target what the finger is on
 * @returns whether the page kept the browser's menu from opening
 */
function contextMenuPrevented(target: Element) {
  const event = new MouseEvent("contextmenu", { bubbles: true, cancelable: true });
  target.dispatchEvent(event);
  return event.defaultPrevented;
}

for (const viewport of ["desktop", "phone"] as const) {
  describe(`UI/Clipped text, ${viewport}`, () => {
    it("cut", async () => {
      const canvasElement = await mount(() => page("Clipped text", box(
        h(UiClippedText, { "text": LONG, "data-testid": "long" }),
        h(UiClippedText, { "text": SHORT, "data-testid": "short" }),
      )), { motion: {}, viewport });
      expect(document.documentElement.clientWidth).toBe(VIEWPORTS[viewport].width);
      const long = canvasElement.querySelector<HTMLElement>("[data-testid=long]")!;
      const short = canvasElement.querySelector<HTMLElement>("[data-testid=short]")!;

      // The text is whole in the page, on one line, cut with an ellipsis.
      expect(long).toHaveTextContent(LONG);
      expect(getComputedStyle(long).textOverflow).toBe("ellipsis");
      await waitFor(() => expect(long).toHaveAttribute("data-cut"));
      expect(long.scrollWidth).toBeGreaterThan(long.clientWidth);

      // Hover: the whole text, then gone.
      await userEvent.hover(long);
      await expectShown(long);
      expect(bubbleText(long)).toBe(LONG);
      await userEvent.unhover(long);
      await expectHidden(long);

      // The keyboard's focus: the cut line is a Tab stop.
      expect(long).toHaveAttribute("tabindex", "0");
      for (let i = 0; i < 10 && document.activeElement !== long; i++)
        await userEvent.tab();
      expect(long).toHaveFocus();
      await expectShown(long);
      long.blur();
      await expectHidden(long);

      // A long press: the bubble stays when the finger lifts, and the next tap anywhere closes it.
      await longPress(long);
      await expectShown(long);
      await sleep(300);
      await expectShown(long);
      await tap(canvasElement.querySelector("h1, h2") ?? document.body);
      await expectHidden(long);

      // A text that fits has no tooltip, no Tab stop and nothing on a long press.
      expect(short).not.toHaveAttribute("data-cut");
      expect(short).not.toHaveAttribute("tabindex");
      await expectNoTooltip(short);
      await longPress(short);
      expect(document.querySelector("[role=tooltip]:popover-open")).toBeNull();

      await parkPointer();
      await finish(canvasElement);
    });

    it("two lines", async () => {
      const canvasElement = await mount(() => page("Clipped text", box(
        h(UiClippedText, { "text": LONG, "lines": 2, "data-testid": "long" }),
        h(UiClippedText, { "text": SHORT, "lines": 2, "data-testid": "short" }),
      )), { motion: {}, viewport });
      const long = canvasElement.querySelector<HTMLElement>("[data-testid=long]")!;
      const short = canvasElement.querySelector<HTMLElement>("[data-testid=short]")!;

      // Two lines, then the ellipsis: cut by its height.
      await waitFor(() => expect(long).toHaveAttribute("data-cut"));
      const lineHeight = Number.parseFloat(getComputedStyle(long).lineHeight);
      expect(long.getBoundingClientRect().height).toBeCloseTo(lineHeight * 2, 0);
      await userEvent.hover(long);
      await expectShown(long);
      expect(bubbleText(long)).toBe(LONG);
      await userEvent.unhover(long);
      await expectHidden(long);

      expect(short).not.toHaveAttribute("data-cut");
      await expectNoTooltip(short);

      await parkPointer();
      await finish(canvasElement);
    });

    it("inside a control", async () => {
      const onClick = vi.fn();
      const canvasElement = await mount(() => page("Clipped text", box(h(UiButton, {
        class: "max-w-full",
        onClick,
      }, () => h(UiClippedText, { "text": LONG, "data-testid": "long" })))), { motion: {}, viewport });
      const long = canvasElement.querySelector<HTMLElement>("[data-testid=long]")!;
      const button = long.closest("button")!;
      await waitFor(() => expect(long).toHaveAttribute("data-cut"));

      // The button is the one Tab stop, and its keyboard focus shows the whole text.
      expect(long).not.toHaveAttribute("tabindex");
      expect(button).toHaveAccessibleName(LONG);
      for (let i = 0; i < 10 && document.activeElement !== button; i++)
        await userEvent.tab();
      expect(button).toHaveFocus();
      await expectShown(long);
      button.blur();
      await expectHidden(long);

      // Hover, as on its own.
      await userEvent.hover(long);
      await expectShown(long);
      await userEvent.unhover(long);
      await expectHidden(long);

      // A long press reads the text and presses nothing; a tap still presses.
      await longPress(long);
      await expectShown(long);
      expect(onClick).not.toHaveBeenCalled();
      await tap(canvasElement.querySelector("h1, h2") ?? document.body);
      await expectHidden(long);
      await tap(button);
      await waitFor(() => expect(onClick).toHaveBeenCalledTimes(1));

      await parkPointer();
      await finish(canvasElement);
    });

    it("a field to copy by hand", async () => {
      const canvasElement = await mount(() => page("Clipped text", box(
        h(UiClippedText, { "text": LONG, "copyable": true, "data-testid": "long" }),
      )), { motion: {}, viewport });
      const long = canvasElement.querySelector<HTMLElement>("[data-testid=long]")!;
      await waitFor(() => expect(long).toHaveAttribute("data-cut"));

      // A held finger gets the browser's own menu (select, copy), and no bubble covers it.
      touch(long, "pointerdown");
      expect(contextMenuPrevented(long)).toBe(false);
      await sleep(700);
      expect(contextMenuPrevented(long)).toBe(false);
      expect(isShown(long)).toBe(false);
      touch(long, "pointercancel");

      // A resting mouse still shows the whole text.
      await userEvent.hover(long);
      await expectShown(long);
      expect(bubbleText(long)).toBe(LONG);
      await userEvent.unhover(long);
      await expectHidden(long);

      await parkPointer();
      await finish(canvasElement);
    });

    it("a long press whose click never comes", async () => {
      const onClick = vi.fn();
      const canvasElement = await mount(() => page("Clipped text", box(
        h(UiClippedText, { "text": LONG, "data-testid": "long" }),
        h(UiButton, { onClick }, () => "Press"),
      )), { motion: {}, viewport });
      const long = canvasElement.querySelector<HTMLElement>("[data-testid=long]")!;
      await waitFor(() => expect(long).toHaveAttribute("data-cut"));

      // The finger is held, then the browser takes it to scroll: no click ends the press. Esc closes the bubble.
      touch(long, "pointerdown");
      await expectShown(long);
      touch(long, "pointercancel");
      await userEvent.keyboard("{Escape}");
      await expectHidden(long);

      // The next tap is the page's again.
      await tap(canvasElement.querySelector("button")!);
      await waitFor(() => expect(onClick).toHaveBeenCalledTimes(1));

      await parkPointer();
      await finish(canvasElement);
    });

    it("inside a block hidden from a screen reader", async () => {
      const canvasElement = await mount(() => page("Clipped text", h("div", { "aria-hidden": "true" }, [
        box(
          h(UiClippedText, { "text": LONG, "data-testid": "long" }),
        ),
      ])), { motion: {}, viewport });
      const long = canvasElement.querySelector<HTMLElement>("[data-testid=long]")!;
      await waitFor(() => expect(long).toHaveAttribute("data-cut"));

      // No Tab stop: the keyboard would land on something a screen reader does not have.
      expect(long).not.toHaveAttribute("tabindex");

      await parkPointer();
      await finish(canvasElement);
    });
  });
}
