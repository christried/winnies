import type { Meta, StoryObj } from "@storybook/vue3-vite";
import type { OverlayRowChallenge } from "../../app/utils/overlay-card";
import type { OverlaySettings } from "../../shared/schemas/overlay-settings";
import { expect, within } from "storybook/test";
import { OVERLAY_SETTINGS_DEFAULTS } from "../../shared/schemas/overlay-settings";
import { withMotionSurface } from "../support/motion-surface";
import { gamesOnShow, picture, restingCard } from "../support/overlay-checks";
import { LOSSES_OVERLAY_WINNIE, OVERLAY_GLOBALS, overlayFrame } from "../support/overlay-frame";
import { speaking } from "../support/words";

// What the Overlay shows by its Owner's settings (#689, spec #477 stories 15 to 23, 28, 29; frame 29e): a 1920 × 1080
// browser source over the busy stand-in, light and Broadcast whatever the toolbar says. A part that is off is not
// rendered and leaves no gap; without the Challenge Timers the rows tighten; a Note never shows. The Winnie is frame
// 18b's page while it tracks Losses, with a Note on Elden Ring: every part has something to show.

const meta = {
  title: "Overlay/What shows",
  tags: ["frame:broadcast"],
  decorators: [withMotionSurface],
  globals: OVERLAY_GLOBALS,
  parameters: {
    motion: { rate: 0.000001, reducedIsCalm: true },
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

/** The Note on Elden Ring, which no setting shows. */
const NOTE = "Remember the Rivers of Blood build";

const WINNIE = {
  ...LOSSES_OVERLAY_WINNIE,
  challenges: (LOSSES_OVERLAY_WINNIE.challenges as (OverlayRowChallenge & { position: number })[]).map(c => c.game === "Elden Ring"
    ? { ...c, note: NOTE }
    : c),
};

function FIRST_PAGE() {
  return {
    page: 0,
    turn: 0,
    fill: { from: 0, ms: 0 },
  };
}

/**
 * The frame with some settings changed from the defaults.
 * @param changes the settings that differ
 * @returns the render function
 */
function shows(changes: Partial<OverlaySettings>) {
  return overlayFrame(WINNIE, "busy", FIRST_PAGE, {}, "en", {
    ...OVERLAY_SETTINGS_DEFAULTS,
    ...changes,
  });
}

/**
 * The rows on show.
 * @param canvasElement the story's canvas
 * @returns their elements
 */
function rowsOf(canvasElement: HTMLElement) {
  return [
    ...canvasElement.querySelectorAll<HTMLElement>("[data-row]"),
  ];
}

/**
 * The space between two rows that follow each other.
 * @param rows the rows on show
 * @returns the gap in px
 */
function rowGap(rows: HTMLElement[]) {
  return rows[1]!.getBoundingClientRect().top - rows[0]!.getBoundingClientRect().bottom;
}

/** The page's games, in the Overlay's order: the Pinned Elden Ring first, the Won ones last. */
const GAMES = [
  "Elden Ring",
  "Cuphead",
  "Super Mario 64",
  "Hollow Knight",
  "Hades",
];

export const TimersOff: Story = {
  name: "Challenge Timers off",
  render: shows({ showTimers: false }),
  async play({ canvasElement }) {
    const canvas = within(canvasElement);
    await restingCard(canvasElement);
    const rows = rowsOf(canvasElement);
    expect(gamesOnShow(canvasElement)).toEqual(GAMES);
    // The rows lose their last column: no Challenge Timer on any of them. The Total Timer stays.
    for (const row of rows)
      expect(within(row).queryByRole("timer")).toBeNull();
    expect(canvas.getByRole("timer", { name: "Total Timer" })).toBeVisible();
    // They tighten (frame 29e at M): 58px tall, 42px Faces, 8px apart.
    for (const row of rows) {
      expect(row.getBoundingClientRect().height).toBe(58);
      expect(row.querySelector("[data-face]")!.getBoundingClientRect().width).toBe(42);
    }
    expect(rowGap(rows)).toBe(8);
    // The rest of today's parts are there: the Counters, the Losses, the pill; still no Note.
    expect(canvasElement.querySelectorAll("[data-counter]").length).toBeGreaterThan(0);
    expect(canvasElement.querySelectorAll("[data-losses-pill]").length).toBe(rows.length);
    expect(canvas.getByText(speaking("en")("overlay.wonCount", { won: 3, total: 5 }))).toBeVisible();
    expect(canvas.queryByText(NOTE)).toBeNull();
    await picture(canvasElement);
  },
};

export const NamesOnly: Story = {
  name: "Everything off but the names",
  render: shows({
    showTotal: false,
    showProgress: false,
    showTimers: false,
    showCounters: false,
    showLosses: false,
    showFaces: false,
  }),
  async play({ canvasElement }) {
    const canvas = within(canvasElement);
    await restingCard(canvasElement);
    // The Winnie's name and the games, nothing else: no timer, no pill, no Face, no Counter, no Losses, no marker.
    expect(canvas.getByRole("heading", { name: "Kitty vs. the world" })).toBeVisible();
    expect(gamesOnShow(canvasElement)).toEqual(GAMES);
    expect(canvas.queryAllByRole("timer")).toEqual([]);
    expect(canvas.queryByText(speaking("en")("overlay.wonCount", { won: 3, total: 5 }))).toBeNull();
    for (const selector of [
      "[data-face]",
      "[data-counter]",
      "[data-losses-pill]",
      "[data-condition]",
      "[data-pin]",
    ])
      expect(canvasElement.querySelector(selector)).toBeNull();
    expect(canvas.queryByText(NOTE)).toBeNull();
    // The game starts the row, 20px in (frame 29e's `noface`), and the rows keep their tight 58px.
    const rows = rowsOf(canvasElement);
    for (const row of rows) {
      const game = row.querySelector("[data-game]")!.getBoundingClientRect();
      expect(game.left - row.getBoundingClientRect().left).toBe(20);
      expect(row.getBoundingClientRect().height).toBe(58);
    }
    // No gap where the Total Timer was: the rows follow the header at the card's 14px.
    const head = canvasElement.querySelector("[data-head]")!.getBoundingClientRect();
    expect(rows[0]!.getBoundingClientRect().top - head.bottom).toBe(14);
    await picture(canvasElement);
  },
};

export const ConditionsAndPinned: Story = {
  name: "Win Conditions and the Pinned marker on",
  render: shows({ showConditions: true, showPinned: true }),
  async play({ canvasElement }) {
    const canvas = within(canvasElement);
    await restingCard(canvasElement);
    // Each Win Condition on its line under its game.
    for (const row of rowsOf(canvasElement)) {
      const game = row.querySelector("[data-game]")!.getBoundingClientRect();
      const condition = row.querySelector("[data-condition]")!.getBoundingClientRect();
      expect(condition.top).toBeGreaterThanOrEqual(game.bottom);
    }
    expect(canvas.getByText("Malenia, no summons")).toBeVisible();
    // The Pinned marker on Elden Ring, the one Pinned Challenge, and only there; a screen reader hears it.
    const pins = [
      ...canvasElement.querySelectorAll<HTMLElement>("[data-pin]"),
    ];
    expect(pins.map(pin => pin.closest<HTMLElement>("[data-row]")!.textContent)).toEqual([
      expect.stringContaining("Elden Ring"),
    ]);
    expect(pins[0]!.getBoundingClientRect().width).toBe(30);
    expect(pins[0]!.closest("[data-game]")!.textContent).toContain(speaking("en")("overlay.row.pinned"));
    // Still no Note: no setting shows it.
    expect(canvas.queryByText(NOTE)).toBeNull();
    await picture(canvasElement);
  },
};
