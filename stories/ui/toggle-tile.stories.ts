import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { expect, fn, userEvent, within } from "storybook/test";
import { h } from "vue";
import UiToggleTile from "../../app/components/ui/toggle-tile.vue";
import { expectQuietAfter } from "../support/component-checks";
import { animations, frames } from "../support/motion-play";
import { withMotionSurface } from "../support/motion-surface";
import { page, panel } from "../support/ui-kit";

// The kit's toggle tile (#608): a large clay toggle with its icon, a big line and a smaller one under it, which the
// Landing's Example run opens its two views with. The words are story strings: the Landing's are in its own stories.

const meta = {
  title: "UI/Toggle tile",
  decorators: [withMotionSurface],
  args: {
    onPress: fn(),
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const labelled = panel({ wrap: false });

interface Spied { onPress: ReturnType<typeof fn> }

/**
 * The tile, named by both of its lines.
 * @param canvasElement the story's canvas
 * @param name its big line, then its small one
 * @returns the tile
 */
const tile = (canvasElement: HTMLElement, name: string) => within(canvasElement).getByRole("button", { name });

export const OffAndOn: Story = {
  render: args => () => page(
    "Toggle tile",
    labelled("pressed false", h(UiToggleTile, {
      icon: "view_carousel",
      title: "For friends",
      view: "Shared View",
      pressed: false,
      ...args,
    })),
    labelled("pressed true, live", h(UiToggleTile, {
      icon: "videocam",
      title: "For chat",
      view: "Stream Overlay",
      pressed: true,
      live: true,
      ...args,
    })),
  ),
  async play({ canvasElement, args }) {
    const spy = (args as unknown as Spied).onPress;
    const off = tile(canvasElement, "For friends, Shared View");
    const on = tile(canvasElement, "For chat, Stream Overlay");
    expect(off).toHaveAttribute("aria-pressed", "false");
    expect(on).toHaveAttribute("aria-pressed", "true");
    expect(off.querySelector("[data-live-dot]")).toBeNull();
    expect(on.querySelector("[data-live-dot]")).not.toBeNull();

    // A press and the keyboard's Enter and Space each say so; the tile holds no state of its own.
    await userEvent.click(off);
    off.focus();
    await userEvent.keyboard("{Enter}");
    await userEvent.keyboard(" ");
    expect(spy).toHaveBeenCalledTimes(3);
    expect(off).toHaveAttribute("aria-pressed", "false");
    off.blur();
  },
};

export const ReducedMotion: Story = {
  render: args => () => page(
    "Toggle tile",
    labelled("pressed true, live", h(UiToggleTile, {
      icon: "videocam",
      title: "For chat",
      view: "Stream Overlay",
      pressed: true,
      live: true,
      ...args,
    })),
  ),
  async play({ canvasElement }) {
    // The Live dot stands still, and a press moves nothing.
    await expectQuietAfter(async () => {
      await frames(3);
      expect(animations()).toHaveLength(0);
      await userEvent.click(tile(canvasElement, "For chat, Stream Overlay"));
    });
    tile(canvasElement, "For chat, Stream Overlay").blur();
  },
};
