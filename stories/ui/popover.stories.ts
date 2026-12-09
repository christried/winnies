import type { Meta, StoryObj } from "@storybook/vue3-vite";
import type { VNode } from "vue";
import { expect, userEvent, within } from "storybook/test";
import { h } from "vue";
import UiButton from "../../app/components/ui/button.vue";
import UiIconButton from "../../app/components/ui/icon-button.vue";
import UiPopover from "../../app/components/ui/popover.vue";
import { expectPopoverClosed, finish, overflowWhileOpening, parkPointer, settled } from "../support/component-checks";
import { headingCss } from "../support/html";
import { withMotion } from "../support/motion-play";
import { withMotionSurface } from "../support/motion-surface";
import { colourOf } from "../support/ui-kit";

// The app's own UiPopover (#396): a raised popover that is not a menu, for the Share menu's dialog and the theme
// popover (#397). It opens from its trigger with R04, closes with R05 on Esc (the focus back on the trigger) and on a
// press outside, and can hold the focus inside (`trapFocus`) or close when the focus leaves (`closeOnFocusOut`). Every
// string below is story copy, not product copy.

const meta = {
  title: "UI/Popover",
  decorators: [withMotionSurface],
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const TRIGGER = "Open popover";

/**
 * A dialog's content: a heading that names it, a line and two buttons.
 * @param slot the slot's values
 * @param slot.titleId the id the heading carries
 * @param tall the line stands 1200px high, taller than any phone
 * @returns the content
 */
function content({ titleId }: { titleId: string }, tall = false): VNode {
  return h("div", { style: "display:flex;flex-direction:column;gap:12px;padding:18px;width:320px;max-width:100%" }, [
    h("h2", { id: titleId, style: `${headingCss};font-size:var(--text-lg);padding:0` }, "Popover title"),
    h("p", { style: `margin:0;color:var(--color-text-muted)${tall ? ";min-height:1200px" : ""}` }, "Anything that is not a menu."),
    h("div", { style: "display:flex;gap:8px" }, [
      h(UiButton, { size: "sm" }, () => "First"),
      h(UiButton, { size: "sm" }, () => "Second"),
    ]),
  ]);
}

/**
 * A page with the popover's trigger at the right and a button after it, on a tall panel the open popover stays inside.
 *
 * @param title the landmark's name and the heading
 * @param props the popover's props
 * @param tall the content is taller than any phone
 * @returns the page
 */
function page(title: string, props: Record<string, unknown>, tall = false): VNode {
  return h("section", {
    "aria-label": title,
    "style": "display:flex;flex-direction:column;align-items:flex-start;gap:16px;padding:24px",
  }, [
    h("div", {
      style: "display:flex;flex-direction:column;align-items:flex-start;gap:16px;padding:16px 20px;min-height:340px;"
        + "min-width:min(100%,440px);background:var(--color-surface);border-radius:var(--radius-xl)",
    }, [
      h("h1", { style: `${headingCss};font-size:var(--text-4xl);padding:0` }, title),
      h("div", { style: "display:flex;gap:12px;align-items:center;align-self:flex-end" }, [
        h(UiPopover, props, {
          trigger: ({ trigger }: { trigger: Record<string, unknown> }) => h(UiIconButton, {
            ...trigger,
            icon: "share",
            label: TRIGGER,
          }),
          default: (slot: { titleId: string }) => content(slot, tall),
        }),
        h(UiButton, {}, () => "After"),
      ]),
    ]),
  ]);
}

const triggerOf = (canvasElement: HTMLElement) => within(canvasElement).getByRole("button", { name: TRIGGER });
const button = (name: string) => within(document.body).getByRole("button", { name });

/** Opens the popover with its trigger, as a person does, and waits for R04 to end. */
async function openIt(canvasElement: HTMLElement) {
  await userEvent.click(triggerOf(canvasElement));
  const dialog = await within(canvasElement).findByRole("dialog", { name: "Popover title" });
  await settled();
  return dialog;
}

function expectClosed(canvasElement: HTMLElement) {
  return expectPopoverClosed(
    triggerOf(canvasElement),
    () => within(canvasElement).queryByRole("dialog"),
  );
}

export const Dialog: Story = {
  render: () => () => page("Popover, a dialog that holds the focus", { trapFocus: true }),
  async play({ canvasElement }) {
    const trigger = triggerOf(canvasElement);
    expect(trigger).toHaveAttribute("aria-haspopup", "dialog");
    expect(trigger).toHaveAttribute("aria-expanded", "false");

    // Open: named by its heading, and the focus is on its first stop.
    await openIt(canvasElement);
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(button("First")).toHaveFocus();

    // Tab and Shift+Tab wrap inside it.
    await userEvent.tab();
    expect(button("Second")).toHaveFocus();
    await userEvent.tab();
    expect(button("First")).toHaveFocus();
    await userEvent.tab({ shift: true });
    expect(button("Second")).toHaveFocus();

    // Esc closes it, and the focus is back on the trigger.
    await userEvent.keyboard("{Escape}");
    await expectClosed(canvasElement);
    expect(trigger).toHaveFocus();

    // A press outside closes it and leaves the focus where the press put it.
    await openIt(canvasElement);
    await userEvent.click(within(canvasElement).getByRole("heading", { level: 1 }));
    await expectClosed(canvasElement);
    expect(trigger).not.toHaveFocus();

    // The trigger toggles it.
    await openIt(canvasElement);
    await userEvent.click(trigger);
    await expectClosed(canvasElement);
    expect(trigger).toHaveFocus();

    // The picture is the open dialog.
    await openIt(canvasElement);
    await parkPointer();
    await finish(canvasElement);
  },
};

export const CloseOnFocusOut: Story = {
  render: () => () => page("Popover, closed when the focus leaves", { closeOnFocusOut: true, label: "Popover title" }),
  async play({ canvasElement }) {
    // Named by `label` here; Tab goes on past the last stop, and the popover closes behind it.
    await openIt(canvasElement);
    expect(button("First")).toHaveFocus();
    await userEvent.tab();
    await userEvent.tab();
    await expectClosed(canvasElement);
    expect(within(canvasElement).getByRole("button", { name: "After" })).toHaveFocus();

    // A press on its own text keeps it open.
    await openIt(canvasElement);
    await userEvent.click(within(document.body).getByText("Anything that is not a menu."));
    await settled();
    expect(within(canvasElement).getByRole("dialog", { name: "Popover title" })).toBeInTheDocument();

    await userEvent.keyboard("{Escape}");
    await expectClosed(canvasElement);
    expect(triggerOf(canvasElement)).toHaveFocus();

    await parkPointer();
    await finish(canvasElement);
  },
};

/** The scroll area of an open panel: the element in it, or the panel itself, whose overflow scrolls. */
function scrollAreaOf(dialog: HTMLElement): HTMLElement {
  const area = [
    dialog,
    ...dialog.querySelectorAll<HTMLElement>("*"),
  ]
    .find(el => ["auto", "scroll"].includes(getComputedStyle(el).overflowY));
  expect(area).toBeDefined();
  return area!;
}

export const NoScrollbarWhileOpening: Story = {
  render: () => () => page("Popover, opening without a scrollbar", { trapFocus: true }),
  async play({ canvasElement }) {
    // R04 lifts the content into place: no frame of it may push the content past the panel's scroll area, which would
    // draw a scrollbar for a moment that then snaps away (#570).
    await withMotion("full", async () => {
      expect(await overflowWhileOpening(() => openIt(canvasElement).then(() => undefined))).toBe(0);
      await userEvent.keyboard("{Escape}");
      await expectClosed(canvasElement);
    });
    await parkPointer();
    await finish(canvasElement);
  },
};

export const TallerThanThePhone: Story = {
  render: () => () => page("Popover, taller than the phone", { trapFocus: true, sheetTitle: "Popover title" }, true),
  parameters: {
    viewport: {
      options: {
        phone: {
          name: "Phone",
          styles: { width: "390px", height: "844px" },
        },
      },
      defaultViewport: "phone",
    },
  },
  async play({ canvasElement }) {
    // A panel taller than the screen stays on it and scrolls inside, down to its last button (#570).
    const dialog = await openIt(canvasElement);
    expect(dialog.getBoundingClientRect().bottom).toBeLessThanOrEqual(window.innerHeight);
    const area = scrollAreaOf(dialog);
    expect(area.scrollHeight).toBeGreaterThan(area.clientHeight);
    // The app's one scrollbar, the page's too: slim, a thumb in the theme's border colour on a transparent track.
    for (const el of [area, document.documentElement]) {
      expect(getComputedStyle(el).scrollbarWidth).toBe("thin");
      expect(getComputedStyle(el).scrollbarColor).toBe(`${colourOf("--color-border")} rgba(0, 0, 0, 0)`);
    }
    area.scrollTop = area.scrollHeight;
    expect(area.scrollTop).toBeGreaterThan(0);
    const last = button("Second").getBoundingClientRect();
    expect(last.bottom).toBeLessThanOrEqual(dialog.getBoundingClientRect().bottom);

    await userEvent.keyboard("{Escape}");
    await expectClosed(canvasElement);
    await parkPointer();
    await finish(canvasElement);
  },
};
