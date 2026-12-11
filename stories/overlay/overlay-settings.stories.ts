import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { expect, within } from "storybook/test";
import { OVERLAY_SETTINGS_DEFAULTS } from "../../shared/schemas/overlay-settings";
import { withMotionSurface } from "../support/motion-surface";
import { dots, gamesOnShow, picture, restingCard } from "../support/overlay-checks";
import { OVERLAY_GLOBALS, overlayFrame, PAGES_WINNIE } from "../support/overlay-frame";
import { speaking } from "../support/words";

// The Overlay by its Owner's Overlay settings (#688, spec #477 stories 25, 39 and 40; frame 29e's "Won hidden"): a
// 1920 × 1080 browser source over the busy stand-in, light and Broadcast whatever the toolbar says. The settings reach
// the card as the Overlay's snapshot hands them: its pages hold the chosen count, and the Won Challenges leave them.

const meta = {
  title: "Overlay/Settings applied",
  tags: ["frame:broadcast"],
  decorators: [withMotionSurface],
  globals: OVERLAY_GLOBALS,
  parameters: {
    motion: { rate: 0.000001, reducedIsCalm: true },
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const ThreeAPageWonHidden: Story = {
  name: "3 a page, Won hidden",
  // Frame 18c's Winnie: 8 Challenges, 3 of them Won. Its 5 open ones deal as 3 and 2.
  render: overlayFrame(PAGES_WINNIE, "busy", () => ({
    page: 0,
    turn: 0,
    fill: { from: 0, ms: 0 },
  }), {}, "en", {
    ...OVERLAY_SETTINGS_DEFAULTS,
    perPage: 3,
    won: "hidden",
  }),
  async play({ canvasElement }) {
    const canvas = within(canvasElement);
    await restingCard(canvasElement);
    // The first page: the chosen 3, Pinned first, then the Workspace's order; no Won row on any page.
    expect(gamesOnShow(canvasElement)).toEqual([
      "Elden Ring",
      "Super Mario 64",
      "Cuphead",
    ]);
    expect(canvas.getAllByRole("listitem").map(row => row.dataset.state)).not.toContain("won");
    expect(dots(canvasElement)).toEqual({ count: 2, active: 0 });
    // The progress still counts every Challenge, the hidden Won ones too (frame 29e).
    // The card speaks its Owner's language, English here, whatever the toolbar's.
    expect(canvas.getByText(speaking("en")("overlay.wonCount", { won: 3, total: 8 }))).toBeVisible();
    await picture(canvasElement);
  },
};
