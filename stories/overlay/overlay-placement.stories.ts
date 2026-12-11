import type { Meta, StoryObj } from "@storybook/vue3-vite";
import type { OverlayPlacement, OverlaySettings } from "../../shared/schemas/overlay-settings";
import { expect, within } from "storybook/test";
import { OVERLAY_SETTINGS_DEFAULTS } from "../../shared/schemas/overlay-settings";
import { withMotionSurface } from "../support/motion-surface";
import { dots, enteredCard, gamesOnShow, picture } from "../support/overlay-checks";
import { COMPLETE_OVERLAY_WINNIE, JUST_WON_ID, JUST_WON_WINNIE, LOSSES_OVERLAY_WINNIE, OVERLAY_GLOBALS, overlayFrame, PAGES_WINNIE, SINGLE_PAGE_WINNIE } from "../support/overlay-frame";
import { speaking } from "../support/words";

// Where the Overlay sits and how big it is (#690, spec #477 stories 30 to 33, 37 and 38; frame 29c): a 1920 × 1080
// browser source over the busy stand-in, light and Broadcast whatever the toolbar says, with the Owner's placement, width
// and size. A corner card keeps the 48 px safe margin to its two edges and grows from its corner; the sidebar runs from
// 48 px below the top to 48 px above the bottom. A size scales the whole card, and the margin stays 48 px.

const meta = {
  title: "Overlay/Placement and size",
  tags: ["frame:broadcast"],
  decorators: [withMotionSurface],
  globals: OVERLAY_GLOBALS,
  parameters: {
    motion: { rate: 0.000001, reducedIsCalm: true },
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

/** The source's edges less the 48 px safe margin. */
const SAFE = {
  left: 48,
  top: 48,
  right: 1920 - 48,
  bottom: 1080 - 48,
};

/**
 * The Overlay's settings with a placement, width and size of their own.
 * @param settings what differs from the defaults
 * @returns the settings
 */
function placed(settings: Partial<OverlaySettings>): OverlaySettings {
  return {
    ...OVERLAY_SETTINGS_DEFAULTS,
    ...settings,
  };
}

/**
 * The card's box in the source, once it has entered.
 * @param canvasElement the story's canvas
 * @returns its box
 */
async function cardBox(canvasElement: HTMLElement): Promise<DOMRect> {
  await enteredCard(canvasElement);
  return canvasElement.querySelector<HTMLElement>("[data-overlay-card]")!.getBoundingClientRect();
}

/**
 * A story of a corner card at the default width and size.
 * @param placement the corner
 * @param edges the two edges it keeps the safe margin to
 * @returns the story
 */
function corner(placement: OverlayPlacement, edges: ("left" | "top" | "right" | "bottom")[]): Story {
  return {
    render: overlayFrame(SINGLE_PAGE_WINNIE, "busy", undefined, {}, "en", placed({ placement })),
    async play({ canvasElement }) {
      const box = await cardBox(canvasElement);
      expect(box.width).toBe(660);
      for (const edge of edges)
        expect(box[edge]).toBe(SAFE[edge]);
      await picture(canvasElement);
    },
  };
}

/**
 * Checks that every row on show takes two lines, as the sidebar's do: the game, then its pills and its timer under it.
 * @param canvasElement the story's canvas
 */
function rowsOnTwoLines(canvasElement: HTMLElement) {
  const rows = [
    ...canvasElement.querySelectorAll<HTMLElement>("[data-row]"),
  ];
  expect(rows.length).toBeGreaterThan(0);
  for (const row of rows) {
    const game = row.querySelector<HTMLElement>("[data-row-game]")!.getBoundingClientRect();
    const end = row.querySelector<HTMLElement>("[data-row-end]")!.getBoundingClientRect();
    const time = row.querySelector<HTMLElement>("[data-row-time]")?.getBoundingClientRect();
    expect(end.top).toBeGreaterThanOrEqual(game.bottom);
    // The pills start the line under the game, the timer, if shown, ends it.
    expect(end.left).toBeCloseTo(game.left, 0);
    if (time) {
      expect(time.top).toBeGreaterThanOrEqual(game.bottom);
      expect(time.right).toBeGreaterThan(game.right - 1);
    }
  }
}

/**
 * Checks the sidebar's header holds the Winnie's name and its progress, and nothing that names its Owner (story 33).
 * @param canvasElement the story's canvas
 * @param name the Winnie's name
 * @param progress the progress pill's words
 */
function headerWithoutOwner(canvasElement: HTMLElement, name: string, progress: string) {
  const heading = within(canvasElement).getByRole("heading", { level: 1 });
  expect(heading).toHaveTextContent(name);
  const words = (text: string) => text.replace(/\s+/g, "");
  expect(words(heading.parentElement!.textContent!)).toBe(words(`${name}${progress}`));
}

export const BottomRight: Story = {
  name: "Bottom right (default)",
  ...corner("bottom-right", ["right", "bottom"]),
};

export const BottomLeft: Story = {
  name: "Bottom left",
  ...corner("bottom-left", ["left", "bottom"]),
};

export const TopRight: Story = {
  name: "Top right",
  ...corner("top-right", ["right", "top"]),
};

export const TopLeft: Story = {
  name: "Top left",
  ...corner("top-left", ["left", "top"]),
};

export const SidebarLeft: Story = {
  name: "Sidebar left",
  // Frame 18b's page while the Winnie tracks Losses: every row has a pill on its second line.
  render: overlayFrame(LOSSES_OVERLAY_WINNIE, "busy", undefined, {}, "en", placed({ placement: "sidebar-left" })),
  async play({ canvasElement }) {
    const box = await cardBox(canvasElement);
    expect(box.width).toBe(520);
    expect(box.left).toBe(SAFE.left);
    expect(box.top).toBe(SAFE.top);
    expect(box.bottom).toBe(SAFE.bottom);
    const card = canvasElement.querySelector<HTMLElement>("[data-pose=\"card-enter\"]")!.getBoundingClientRect();
    expect(card.height).toBe(box.height);
    rowsOnTwoLines(canvasElement);
    headerWithoutOwner(canvasElement, LOSSES_OVERLAY_WINNIE.name, speaking("en")("overlay.wonCount", { won: 3, total: 5 }));
    await picture(canvasElement);
  },
};

export const SidebarRight: Story = {
  name: "Sidebar right, two pages",
  // Frame 18c's Winnie, 8 Challenges on two pages: the dots sit at the sidebar's foot.
  render: overlayFrame(PAGES_WINNIE, "busy", undefined, {}, "en", placed({ placement: "sidebar-right" })),
  async play({ canvasElement }) {
    const box = await cardBox(canvasElement);
    expect(box.width).toBe(520);
    expect(box.right).toBe(SAFE.right);
    expect(box.top).toBe(SAFE.top);
    expect(box.bottom).toBe(SAFE.bottom);
    expect(dots(canvasElement)).toEqual({ count: 2, active: 0 });
    const foot = canvasElement.querySelector<HTMLElement>("[data-page-dots]")!.getBoundingClientRect();
    // The card's 22 px padding under the dots.
    expect(foot.bottom).toBeCloseTo(SAFE.bottom - 22, 0);
    rowsOnTwoLines(canvasElement);
    expect(gamesOnShow(canvasElement)).toHaveLength(4);
    await picture(canvasElement);
  },
};

/**
 * A story of the card at a width, in a corner or the sidebar.
 * @param settings the placement and the width
 * @param width the card's width in px
 * @returns the story
 */
function wide(settings: Pick<OverlaySettings, "placement" | "width">, width: number): Story {
  return {
    render: overlayFrame(SINGLE_PAGE_WINNIE, "busy", undefined, {}, "en", placed(settings)),
    async play({ canvasElement }) {
      const box = await cardBox(canvasElement);
      expect(box.width).toBe(width);
      expect(box.right).toBe(SAFE.right);
      expect(box.bottom).toBe(SAFE.bottom);
      await picture(canvasElement);
    },
  };
}

export const CornerNarrow: Story = {
  name: "Corner, narrow",
  ...wide({ placement: "bottom-right", width: "narrow" }, 540),
};

export const CornerWide: Story = {
  name: "Corner, wide",
  ...wide({ placement: "bottom-right", width: "wide" }, 800),
};

export const SidebarNarrow: Story = {
  name: "Sidebar, narrow",
  ...wide({ placement: "sidebar-right", width: "narrow" }, 440),
};

export const SidebarWide: Story = {
  name: "Sidebar, wide",
  ...wide({ placement: "sidebar-right", width: "wide" }, 620),
};

/**
 * A story of the default corner card at a size: every length times its factor, the safe margin still 48 px.
 * @param size the size
 * @param scale its factor
 * @returns the story
 */
function sized(size: OverlaySettings["size"], scale: number): Story {
  return {
    render: overlayFrame(PAGES_WINNIE, "busy", undefined, {}, "en", placed({ size })),
    async play({ canvasElement }) {
      const box = await cardBox(canvasElement);
      expect(box.width).toBeCloseTo(660 * scale, 0);
      expect(box.right).toBeCloseTo(SAFE.right, 0);
      expect(box.bottom).toBeCloseTo(SAFE.bottom, 0);
      // Proportions hold: the Total Timer's well and a row grow by the same factor (at M 96 and 66 px).
      const well = canvasElement.querySelector<HTMLElement>("[data-pose=\"card-enter\"] > :nth-child(2)")!;
      expect(well.getBoundingClientRect().height).toBeCloseTo(96 * scale, 0);
      const row = canvasElement.querySelector<HTMLElement>("[data-row]")!;
      expect(row.getBoundingClientRect().height).toBeCloseTo(66 * scale, 0);
      expect(box.top).toBeGreaterThanOrEqual(SAFE.top);
      await picture(canvasElement);
    },
  };
}

export const SizeS: Story = {
  name: "Size S",
  ...sized("s", 0.8),
};

export const SizeXL: Story = {
  name: "Size XL",
  ...sized("xl", 1.4),
};

/**
 * Checks that a part of the Overlay lies inside the 1920 × 1080 source.
 * @param el the part
 */
function insideSource(el: HTMLElement) {
  const box = el.getBoundingClientRect();
  expect(box.left).toBeGreaterThanOrEqual(0);
  expect(box.top).toBeGreaterThanOrEqual(0);
  expect(box.right).toBeLessThanOrEqual(1920);
  expect(box.bottom).toBeLessThanOrEqual(1080);
}

export const TopLeftComplete: Story = {
  name: "Top left, Complete",
  // The source has no room above a top corner's card: the Complete banner hangs below it.
  render: overlayFrame(COMPLETE_OVERLAY_WINNIE, "busy", undefined, {}, "en", placed({ placement: "top-left" })),
  async play({ canvasElement }) {
    const box = await cardBox(canvasElement);
    expect(box.top).toBe(SAFE.top);
    const banner = canvasElement.querySelector<HTMLElement>("[data-complete-banner]")!;
    await Promise.all(banner.getAnimations().map(a => a.finished));
    expect(banner.getBoundingClientRect().top).toBeGreaterThan(box.bottom);
    insideSource(banner);
    await picture(canvasElement);
  },
};

export const SidebarNarrowJustWon: Story = {
  name: "Sidebar left, narrow, a Challenge just Won",
  // The WON! stamp over a 440 px sidebar stays on the screen.
  render: overlayFrame(JUST_WON_WINNIE, "busy", () => ({
    page: 0,
    turn: 0,
    fill: { from: 0.4, ms: 0 },
    stamp: { id: JUST_WON_ID, phase: "show", until: 0 },
  }), {}, "en", placed({ placement: "sidebar-left", width: "narrow" })),
  async play({ canvasElement }) {
    const box = await cardBox(canvasElement);
    expect(box.width).toBe(440);
    const stamp = canvasElement.querySelector<HTMLElement>("[data-won-stamp]")!;
    await Promise.all(stamp.getAnimations().map(a => a.finished));
    expect(stamp.offsetWidth).toBeLessThanOrEqual(440);
    insideSource(stamp);
    await picture(canvasElement);
  },
};

export const SidebarComplete: Story = {
  name: "Sidebar right, Complete",
  // The sidebar runs the source's height: the Complete banner hangs over its top.
  render: overlayFrame(COMPLETE_OVERLAY_WINNIE, "busy", undefined, {}, "en", placed({ placement: "sidebar-right" })),
  async play({ canvasElement }) {
    await cardBox(canvasElement);
    const banner = canvasElement.querySelector<HTMLElement>("[data-complete-banner]")!;
    await Promise.all(banner.getAnimations().map(a => a.finished));
    insideSource(banner);
    await picture(canvasElement);
  },
};

export const SidebarWithoutFacesAndTimers: Story = {
  name: "Sidebar left, no Faces and no Challenge Timers",
  // The rows keep their two lines: the game on its own, then the pills, from the row's left edge.
  render: overlayFrame(LOSSES_OVERLAY_WINNIE, "busy", undefined, {}, "en", placed({
    placement: "sidebar-left",
    showFaces: false,
    showTimers: false,
  })),
  async play({ canvasElement }) {
    await cardBox(canvasElement);
    expect(canvasElement.querySelector("[data-row-time]")).toBeNull();
    rowsOnTwoLines(canvasElement);
    await picture(canvasElement);
  },
};
