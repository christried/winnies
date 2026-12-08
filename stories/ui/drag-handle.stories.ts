import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { expect, fn, within } from "storybook/test";
import { h } from "vue";
import UiDragHandle from "../../app/components/ui/drag-handle.vue";
import { finish, parkPointer } from "../support/component-checks";
import { withMotionSurface } from "../support/motion-surface";
import { expectNoTooltip, expectTooltip } from "../support/tooltip";
import { labelled, page } from "../support/ui-kit";

// The app's own UiDragHandle (#421, #422): the handoff's `drag-handle` (03-components.md), the `drag_indicator` grip in its
// 22px column. It only says that a pointer took hold of it; the list it belongs to does the dragging, and its row
// decides when it shows (`stories/run/reorder.stories.ts`). The name is the row's wording with a story's game.

const NAME = "Drag to reorder, Celeste";

const meta = {
  title: "UI/Drag handle",
  decorators: [withMotionSurface],
  args: {
    onGrab: fn(),
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

interface Spied { onGrab: ReturnType<typeof fn> }
const spied = (args: unknown) => args as Spied;

/**
 * A pointer going down on the grip.
 * @param button the mouse button: 0 is the main one, and what a finger or a pen sends
 * @returns the event
 */
function press(button: number) {
  return new PointerEvent("pointerdown", {
    bubbles: true,
    cancelable: true,
    pointerId: 1,
    button,
  });
}

export const Default: Story = {
  render: args => () => page(
    "Drag handle",
    labelled("at rest", h(UiDragHandle, { label: NAME, onGrab: spied(args).onGrab })),
    labelled("held true", h(UiDragHandle, { label: "Drag to reorder, Hades", held: true })),
    labelled("focus", h(UiDragHandle, { label: "Drag to reorder, Cuphead", class: "is-focus" })),
    labelled("picked true", h(UiDragHandle, { label: "Drag to reorder, Hollow Knight", picked: true })),
  ),
  async play({ canvasElement, args }) {
    const spy = spied(args).onGrab;
    spy.mockClear();
    const canvas = within(canvasElement);
    const grip = await canvas.findByRole("button", { name: NAME });

    // The 22px column of the row's grid, and a hand that says the row can be taken.
    expect(grip.getBoundingClientRect().width).toBe(22);
    // The clay hands (#630), with the system's last.
    expect(getComputedStyle(grip).cursor).toMatch(/cursor-grab\.png.* grab$/);
    expect(getComputedStyle(canvas.getByRole("button", { name: "Drag to reorder, Hades" })).cursor).toMatch(/cursor-grabbing\.png.* grabbing$/);
    // A finger on it drags the row, not the page.
    expect(getComputedStyle(grip).touchAction).toBe("none");

    // The main button takes hold, and the press selects no text; any other button is not a grab.
    const main = press(0);
    grip.dispatchEvent(main);
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy).toHaveBeenLastCalledWith(main);
    expect(main.defaultPrevented).toBe(true);
    const secondary = press(2);
    grip.dispatchEvent(secondary);
    expect(spy).toHaveBeenCalledTimes(1);
    expect(secondary.defaultPrevented).toBe(false);

    // It is a stop for Tab, with the kit's focus ring.
    grip.focus();
    expect(grip).toHaveFocus();
    const ringed = canvas.getByRole("button", { name: "Drag to reorder, Cuphead" });
    expect(getComputedStyle(ringed).outlineStyle).toBe("solid");

    // A sortable control (#422), pressed while the keyboard holds its row.
    expect(grip).toHaveAttribute("aria-roledescription", "sortable");
    expect(grip).toHaveAttribute("aria-pressed", "false");
    expect(canvas.getByRole("button", { name: "Drag to reorder, Hollow Knight" })).toHaveAttribute("aria-pressed", "true");

    await parkPointer();
    await finish(canvasElement);
  },
};

// The tooltip (#510): "Drag to reorder" repeats the name, so the keyboard hint stays the grip's only description. A grip
// whose row is dragged or picked up shows none.
export const Tooltip: Story = {
  render: () => () => page(
    "Drag handle tooltip",
    h("p", { id: "grip-hint" }, "Space picks the row up, the arrows move it."),
    labelled("at rest", h(UiDragHandle, { label: NAME, describedby: "grip-hint" })),
    labelled("held true", h(UiDragHandle, { label: "Drag to reorder, Hades", held: true })),
    labelled("picked true", h(UiDragHandle, { label: "Drag to reorder, Hollow Knight", picked: true })),
  ),
  async play({ canvasElement }) {
    const canvas = within(canvasElement);
    const grip = await canvas.findByRole("button", { name: NAME });
    await expectTooltip(grip, "Drag to reorder", false);
    expect(grip).toHaveAccessibleDescription("Space picks the row up, the arrows move it.");
    await expectNoTooltip(canvas.getByRole("button", { name: "Drag to reorder, Hades" }));
    await expectNoTooltip(canvas.getByRole("button", { name: "Drag to reorder, Hollow Knight" }));
    await parkPointer();
    await finish(canvasElement);
  },
};
