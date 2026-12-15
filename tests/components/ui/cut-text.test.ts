import { waitFor } from "@testing-library/dom";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { h, ref } from "vue";
import UiButton from "../../../app/components/ui/button.vue";
import UiCombobox from "../../../app/components/ui/combobox.vue";
import UiCutText from "../../../app/components/ui/cut-text.vue";
import UiMenuItem from "../../../app/components/ui/menu-item.vue";
import UiMenu from "../../../app/components/ui/menu.vue";
import { finish, parkPointer, settled } from "../support/component-checks";
import { withDialect } from "../support/motion-play";
import { mount } from "../support/mount";
import { expectPhoneWidth } from "../support/phone";
import { expectHidden, expectNoTooltip, expectShown, expectTooltip, isShown, tap, tooltipOf } from "../support/tooltip";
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

/**
 * A finger's pointer event, sent by hand: a test runner's touch has no cancel and no move of its own.
 * @param type the event
 * @param target what the finger touches
 * @param dx how far right of where it went down
 */
function finger(type: "pointerdown" | "pointermove" | "pointercancel", target: Element, dx = 0) {
  const box = target.getBoundingClientRect();
  target.dispatchEvent(new PointerEvent(type, {
    pointerType: "touch",
    pointerId: 7,
    isPrimary: true,
    bubbles: true,
    cancelable: type !== "pointercancel",
    clientX: box.left + 10 + dx,
    clientY: box.top + 5,
  }));
}

/** The number of bubbles up in the page. */
const openBubbles = () => document.querySelectorAll("[role=tooltip]:popover-open").length;

/**
 * A menu of one item whose label and detail are both cut.
 * @param room the space above the menu's trigger, in px, for a bubble over the item
 */
function menuWithDetail(room = 0) {
  return () => page(
    "Cut text in a menu item with a detail",
    h("div", { style: `height:${room}px` }),
    h(UiMenu, {}, {
      trigger: ({ trigger }: { trigger: Record<string, unknown> }) => h(UiButton, { ...trigger }, () => "Open the menu"),
      default: () => [
        h(UiMenuItem, { detail: LONGER }, () => LONG),
        h(UiMenuItem, {}, () => SHORT),
      ],
    }),
  );
}

/**
 * Opens a menu from the keyboard and waits for its first item's focus.
 * @param canvasElement the part's container
 * @returns the menu and its first item
 */
async function openByKeyboard(canvasElement: HTMLElement) {
  const trigger = canvasElement.querySelector("button")!;
  trigger.focus();
  await userEvent.keyboard("{Enter}");
  const menu = await waitFor(() => document.querySelector<HTMLElement>("[role=menu]")!);
  const item = menu.querySelector<HTMLElement>("[role=menuitem]")!;
  await waitFor(() => expect(item).toHaveFocus());
  return { trigger, menu, item };
}

// Firefox has no anchor positioning yet: the stub answers `false` for the property the tooltip asks about.
function withoutAnchors() {
  const original = CSS.supports.bind(CSS);
  CSS.supports = ((...args: [string, string?]) => args[0] === "position-area"
    ? false
    : original(...args as [string, string])) as typeof CSS.supports;
  return () => {
    CSS.supports = original;
  };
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

      // The bubble stands over its line, the line's own style beside the anchor it needs: on top of it, and across it.
      await userEvent.hover(two);
      await expectShown(two);
      await settled();
      const bubble = tooltipOf(two)!.querySelector("[data-bubble]")!.getBoundingClientRect();
      const box = two.getBoundingClientRect();
      expect(box.top - bubble.bottom).toBeCloseTo(10, 0);
      expect(bubble.left).toBeLessThan(box.right);
      expect(bubble.right).toBeGreaterThan(box.left);
      await userEvent.unhover(two);
      await expectHidden(two);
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

  it("a menu item's cut label shows the words it reads, on hover and on the item's keyboard focus", async () => {
    const canvasElement = await mount(() => page(
      "Cut text in a menu",
      h(UiMenu, {}, {
        trigger: ({ trigger }: { trigger: Record<string, unknown> }) => h(UiButton, { ...trigger }, () => "Open the menu"),
        default: () => [
          h(UiMenuItem, {}, () => LONG),
          h(UiMenuItem, {}, () => SHORT),
        ],
      }),
    ), { motion: {} });
    const trigger = canvasElement.querySelector("button")!;

    await withDialect(null, async () => {
      trigger.focus();
      await userEvent.keyboard("{ArrowDown}");
      const menu = await waitFor(() => document.querySelector<HTMLElement>("[role=menu]")!);
      const [long, short] = [
        ...menu.querySelectorAll<HTMLElement>("[role=menuitem]"),
      ];
      const label = long!.querySelector<HTMLElement>("[data-menu-label]")!;
      await waitFor(() => expect(long).toHaveFocus());
      await waitFor(() => expect(label.scrollWidth).toBeGreaterThan(label.clientWidth));
      expect(label).not.toHaveAttribute("tabindex");
      expect(long).toHaveAccessibleName(LONG);
      expect(tooltipOf(label)).toHaveTextContent(LONG);

      // The opening's focus is the keyboard's: the bubble is up; the next item's is not cut and has none.
      await expectShown(label);
      await userEvent.keyboard("{ArrowDown}");
      expect(short).toHaveFocus();
      await expectHidden(label);
      expect(tooltipOf(short!.querySelector("[data-menu-label]")!)).toBeNull();

      await userEvent.hover(label);
      await expectShown(label);
      await userEvent.unhover(label);
      await expectHidden(label);
      await userEvent.keyboard("{Escape}");
    });

    await parkPointer();
    await finish(canvasElement);
  });

  it("inside a part hidden from a screen reader, a cut text is no Tab stop; a mouse still reads it", async () => {
    const canvasElement = await mount(() => page(
      "Cut text in a picture",
      card(
        "Hidden",
        240,
        h("div", { "aria-hidden": "true" }, [
          h(UiCutText, { "text": LONG, "data-line": "hidden" }),
        ]),
      ),
    ), { motion: {} });
    const line = lineOf(canvasElement, "hidden");
    await waitFor(() => expect(line.scrollWidth).toBeGreaterThan(line.clientWidth));
    expect(line).not.toHaveAttribute("tabindex");

    await withDialect(null, async () => {
      await userEvent.hover(line);
      await expectShown(line);
      await userEvent.unhover(line);
      await expectHidden(line);
    });

    await parkPointer();
    await finish(canvasElement);
  });

  it("a menu opened from the keyboard on a cut item closes on the first Esc, its bubble with it", async () => {
    const canvasElement = await mount(menuWithDetail(), { motion: {} });

    await withDialect(null, async () => {
      const { trigger, item } = await openByKeyboard(canvasElement);
      const label = item.querySelector<HTMLElement>("[data-menu-label]")!;
      await waitFor(() => expect(label.scrollWidth).toBeGreaterThan(label.clientWidth));
      await expectShown(label);

      await userEvent.keyboard("{Escape}");
      await waitFor(() => expect(trigger).toHaveAttribute("aria-expanded", "false"));
      expect(trigger).toHaveFocus();
      expect(openBubbles()).toBe(0);
    });

    await parkPointer();
    await finish(canvasElement);
  });

  it("a control's keyboard focus shows one bubble, which holds every cut line of it", async () => {
    const canvasElement = await mount(menuWithDetail(), { motion: {} });

    await withDialect(null, async () => {
      const { item } = await openByKeyboard(canvasElement);
      const label = item.querySelector<HTMLElement>("[data-menu-label]")!;
      const detail = item.querySelector<HTMLElement>("[data-menu-detail]")!;
      await waitFor(() => expect(detail.scrollWidth).toBeGreaterThan(detail.clientWidth));
      await expectShown(label);
      await settled();
      expect(openBubbles()).toBe(1);
      const bubble = tooltipOf(label)!.querySelector("[data-bubble]")!;
      expect(bubble).toHaveTextContent(LONG);
      expect(bubble).toHaveTextContent(LONGER);

      // A resting mouse reads one line: its own.
      await userEvent.hover(detail);
      await expectShown(detail);
      expect(tooltipOf(detail)!.querySelector("[data-bubble]")!.textContent?.trim()).toBe(LONGER);
      await userEvent.unhover(detail);
      await userEvent.keyboard("{Escape}");
    });

    await parkPointer();
    await finish(canvasElement);
  });

  it("without anchor positioning, a control's focus puts the bubble over the cut line, not over the control", async () => {
    const restore = withoutAnchors();
    try {
      const canvasElement = await mount(menuWithDetail(240), { motion: {} });
      await withDialect(null, async () => {
        const { item } = await openByKeyboard(canvasElement);
        const label = item.querySelector<HTMLElement>("[data-menu-label]")!;
        // Once the menu has opened and stands still, the focus comes back to the item: the bubble is placed then.
        await settled();
        await userEvent.keyboard("{ArrowDown}");
        await expectHidden(label);
        await userEvent.keyboard("{ArrowUp}");
        await expectShown(label);
        await settled();
        const bubble = tooltipOf(label)!.querySelector("[data-bubble]")!.getBoundingClientRect();
        const line = label.getBoundingClientRect();
        expect(line.top - item.getBoundingClientRect().top).toBeGreaterThan(4);
        expect(line.top - bubble.bottom).toBeCloseTo(10, 0);
        await userEvent.keyboard("{Escape}");
      });
      await parkPointer();
      await finish(canvasElement);
    }
    finally {
      restore();
    }
  });

  it("a listbox's highlighted option shows its cut text whole, and Esc closes the list at once", async () => {
    const model = ref("");
    const canvasElement = await mount(() => page(
      "Cut text in a listbox",
      card(
        "A combobox",
        400,
        h(UiCombobox, {
          "label": "Game",
          "listLabel": "Game suggestions",
          "modelValue": model.value,
          "onUpdate:modelValue": (value: string) => (model.value = value),
          "suggest": async () => [LONGER, SHORT],
        }),
      ),
    ), { motion: {} });
    const field = canvasElement.querySelector<HTMLElement>("input")!;

    await withDialect(null, async () => {
      await userEvent.type(field, "a");
      const list = await waitFor(() => {
        const found = document.querySelector<HTMLElement>("[role=listbox]");
        expect(found).not.toBeNull();
        return found!;
      });
      const [long, short] = [
        ...list.querySelectorAll<HTMLElement>("[role=option]"),
      ];
      const line = long!.querySelector<HTMLElement>("[data-cut-text]")!;
      await waitFor(() => expect(line.scrollHeight).toBeGreaterThan(line.clientHeight));
      expect(isShown(line)).toBe(false);

      await userEvent.keyboard("{ArrowDown}");
      await expectShown(line);
      expect(tooltipOf(line)).toHaveTextContent(LONGER);
      await userEvent.keyboard("{ArrowDown}");
      await expectHidden(line);
      expect(tooltipOf(short!.querySelector<HTMLElement>("[data-cut-text]")!)).toBeNull();
      await userEvent.keyboard("{ArrowUp}");
      await expectShown(line);

      await userEvent.keyboard("{Escape}");
      await waitFor(() => expect(document.querySelector("[role=listbox]")).toBeNull());
      expect(field).toHaveFocus();
      expect(openBubbles()).toBe(0);
    });

    await parkPointer();
    await finish(canvasElement);
  });

  it("on a phone, a resting finger selects nothing, and the platform's own long press, taking the touch, shows the bubble", async () => {
    const canvasElement = await mount(twoLines(320), { motion: {}, viewport: "phone" });
    expectPhoneWidth();
    const long = lineOf(canvasElement, "long");
    await waitFor(() => expect(long.scrollWidth).toBeGreaterThan(long.clientWidth));

    await withDialect(null, async () => {
      // A finger that rests asks for no text selection, which a phone would start instead of the long press.
      expect(getComputedStyle(long).userSelect).not.toBe("none");
      finger("pointerdown", long);
      expect(getComputedStyle(long).userSelect).toBe("none");
      // A phone that takes a resting touch for its own long press cancels it, without a context menu.
      await sleep(350);
      finger("pointercancel", long);
      await expectShown(long);
      expect(getComputedStyle(long).userSelect).not.toBe("none");
      await tap(canvasElement.querySelector("h1")!);
      await expectHidden(long);

      // A touch cancelled at once is a scroll: nothing shows.
      finger("pointerdown", long);
      await sleep(50);
      finger("pointercancel", long);
      await sleep(700);
      expect(isShown(long)).toBe(false);
    });

    await parkPointer();
    await finish(canvasElement);
  });

  it("a finger that scrolls off a cut text in a control leaves the control's later keyboard focus its bubble", async () => {
    const canvasElement = await mount(() => page(
      "Cut text in a control, scrolled past",
      card(
        "In a button",
        260,
        h(UiButton, { style: "max-width:100%" }, () => h(UiCutText, { "text": LONG, "data-line": "in-button" })),
      ),
    ), { motion: {} });
    const line = lineOf(canvasElement, "in-button");
    const button = line.closest("button")!;
    await waitFor(() => expect(line.scrollWidth).toBeGreaterThan(line.clientWidth));

    await withDialect(null, async () => {
      for (const scroll of [
        () => finger("pointermove", line, 40),
        () => finger("pointercancel", line),
      ]) {
        // A finger goes down and scrolls: it moves too far, or the browser takes the touch. No click follows.
        finger("pointerdown", line);
        scroll();
        await sleep(600);
        expect(isShown(line)).toBe(false);

        for (let i = 0; i < 20 && document.activeElement !== button; i++)
          await userEvent.tab();
        expect(button).toHaveFocus();
        await expectShown(line);
        button.blur();
        await expectHidden(line);
      }
    });

    await parkPointer();
    await finish(canvasElement);
  });
});
