import type { Meta, StoryObj } from "@storybook/vue3-vite";
import type { VNode } from "vue";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { h } from "vue";
import UiButton from "../../app/components/ui/button.vue";
import UiIconButton from "../../app/components/ui/icon-button.vue";
import UiPopover from "../../app/components/ui/popover.vue";
import { finish, parkPointer, settled } from "../support/component-checks";
import { headingCss } from "../support/html";
import { withMotionSurface } from "../support/motion-surface";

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

/** A dialog's content: a heading that names it, a line and two buttons. */
function content({ titleId }: { titleId: string }): VNode {
  return h("div", { style: "display:flex;flex-direction:column;gap:12px;padding:18px;width:320px" }, [
    h("h2", { id: titleId, style: `${headingCss};font-size:var(--text-lg);padding:0` }, "Popover title"),
    h("p", { style: "margin:0;color:var(--color-text-muted)" }, "Anything that is not a menu."),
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
 * @returns the page
 */
function page(title: string, props: Record<string, unknown>): VNode {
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
          default: content,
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

async function expectClosed(canvasElement: HTMLElement) {
  await waitFor(() => expect(within(canvasElement).queryByRole("dialog")).toBeNull());
  expect(triggerOf(canvasElement)).toHaveAttribute("aria-expanded", "false");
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
