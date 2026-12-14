import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import OverlaySettingsShows from "../../app/components/overlay-settings/overlay-settings-shows.vue";
import { withMotionSurface } from "../support/motion-surface";
import { overlaySettingsColumn } from "../support/overlay-settings-column";
import { t } from "../support/words";

// Winniebert's switch on What shows (#694, spec #477 stories 26 and 27; frame 29a): the last switch of the group, off by
// default, with its line under it. A press reports the change as the page gets it.

const meta = {
  title: "Overlay settings/What shows, Winniebert",
  tags: ["frame:workspace", "look:minimal"],
  decorators: [withMotionSurface],
  args: {
    onUpdate: fn(),
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const Switch: Story = {
  render: args => overlaySettingsColumn("OverlaySettingsWinniebertColumn", [OverlaySettingsShows], args),
  async play({ canvasElement, args }) {
    const onUpdate = (args as Record<string, ReturnType<typeof fn>>).onUpdate;
    const canvas = within(canvasElement);
    const bert = canvas.getByRole("switch", {
      name: t("overlaySettings.shows.winniebert"),
    });
    expect(canvas.getAllByRole("switch").at(-1)).toBe(bert);
    expect(bert).toHaveAttribute("aria-checked", "false");
    expect(canvas.getByText(t("overlaySettings.shows.winniebertNote"))).toBeVisible();

    await userEvent.click(bert);
    expect(onUpdate).toHaveBeenLastCalledWith({ showWinniebert: true });
    await waitFor(() => expect(bert).toHaveAttribute("aria-checked", "true"));
  },
};
