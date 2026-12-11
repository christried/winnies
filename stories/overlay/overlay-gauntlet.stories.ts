import type { Meta, StoryObj } from "@storybook/vue3-vite";
import type { SharedWinnie } from "../../app/utils/shared-view";
import { expect, within } from "storybook/test";
import { h } from "vue";
import OverlayResetCard from "../../app/components/overlay/overlay-reset-card.vue";
import { sharedGauntlet } from "../../app/utils/shared-view";
import { OVERLAY_SETTINGS_DEFAULTS } from "../../shared/schemas/overlay-settings";
import { withMotionSurface } from "../support/motion-surface";
import { enteredCard, picture, restingCard } from "../support/overlay-checks";
import { OVERLAY_GLOBALS, overlayFrame } from "../support/overlay-frame";
import { SHARED_GAUNTLET, SHARED_GAUNTLET_PER_CHALLENGE, sharedReset } from "../support/shared-fixtures";
import { speaking } from "../support/words";

// A Gauntlet on the Overlay (spec #698, #737; frame 25i): a line under the card's header with the Gauntlet chip, the Run
// and the Lives, whatever the Owner's Overlay settings say; rows that show the Run's Losses and time with no totals, and
// Per Challenge their own Lives; and for about 8 seconds after a Reset a Cocoa card in the middle of the stream. A
// 1920 × 1080 browser source, light and Broadcast whatever the toolbar says.

const meta = {
  title: "Overlay/Gauntlet",
  tags: ["frame:broadcast"],
  decorators: [withMotionSurface],
  globals: OVERLAY_GLOBALS,
  parameters: {
    motion: { rate: 0.000001, reducedIsCalm: true },
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

// The card speaks its Owner's language, English here, whatever the story's (#545): the German run renders it in English too.
const t = speaking("en");

/** The Gauntlet at its last Life: Elden Ring has lost 4 of the 5 in Run 4. */
const LAST_LIFE: SharedWinnie = {
  ...SHARED_GAUNTLET,
  challenges: SHARED_GAUNTLET.challenges.map(c => c.game === "Elden Ring"
    ? { ...c, runLosses: 4, losses: 11 }
    : c),
};

/**
 * Checks the Gauntlet's line: the chip, the Run and the Lives.
 * @param canvasElement the story's canvas
 * @param run the Run
 * @param left the pool's Lives left
 * @param lives the Lives of a Run
 * @returns the line
 */
function expectLine(canvasElement: HTMLElement, run: number, left: number, lives: number) {
  const line = canvasElement.querySelector<HTMLElement>("[data-overlay-card] [data-gauntlet-line]")!;
  const inLine = within(line);
  expect(inLine.getByText(t("workspace.summary.gauntlet.chip"))).toBeVisible();
  expect(inLine.getByText(t("workspace.summary.gauntlet.run", { run }))).toBeVisible();
  expect(inLine.getByRole("img", {
    name: t("ui.lives.label", { left, lives }, lives),
  })).toHaveTextContent(`${left} / ${lives}`);
  return line;
}

export const Frame25iLine: Story = {
  name: "25i The Gauntlet line",
  render: overlayFrame(SHARED_GAUNTLET),
  async play({ canvasElement }) {
    await restingCard(canvasElement);
    expectLine(canvasElement, 4, 3, 5);
    // The rows show the Run's Losses, with no totals
    const elden = canvasElement.querySelector<HTMLElement>("[data-row] [data-losses]")!;
    expect(elden).toHaveTextContent("2");
    expect(canvasElement.querySelector("[data-losses-total], [data-time-total]")).toBeNull();
    await picture(canvasElement);
  },
};

export const Frame25iLineEverythingOff: Story = {
  name: "25i The Gauntlet line, with every part of the card off",
  render: overlayFrame(SHARED_GAUNTLET, "busy", undefined, {}, "en", {
    ...OVERLAY_SETTINGS_DEFAULTS,
    showName: false,
    showTotal: false,
    showProgress: false,
    showTimers: false,
  }),
  async play({ canvasElement }) {
    await restingCard(canvasElement);
    // Not one of the settings' switches: it shows whatever they say
    expectLine(canvasElement, 4, 3, 5);
    await picture(canvasElement);
  },
};

export const Frame25iLastLifeDark: Story = {
  name: "25i The last Life, on a dark card",
  render: overlayFrame(LAST_LIFE, "dark", undefined, {}, "en", { ...OVERLAY_SETTINGS_DEFAULTS, background: "dark" }),
  async play({ canvasElement }) {
    await restingCard(canvasElement);
    const line = expectLine(canvasElement, 4, 1, 5);
    expect(line.querySelector("[data-shield=last]")).not.toBeNull();
    await picture(canvasElement);
  },
};

export const Frame25iPerChallenge: Story = {
  name: "25i Lives Per Challenge, in the sidebar",
  render: overlayFrame(SHARED_GAUNTLET_PER_CHALLENGE, "busy", undefined, {}, "en", { ...OVERLAY_SETTINGS_DEFAULTS, placement: "sidebar-right" }),
  async play({ canvasElement }) {
    await enteredCard(canvasElement);
    const line = canvasElement.querySelector<HTMLElement>("[data-overlay-card] [data-gauntlet-line]")!;
    expect(within(line).getByText(t("workspace.summary.gauntlet.perChallenge", { lives: 3 }, 3))).toBeVisible();
    // Each Open row its own Lives; Elden Ring is on its last
    const elden = canvasElement.querySelector<HTMLElement>("[data-row] [data-life-pill]")!;
    expect(elden).toHaveAccessibleName(t("ui.lives.label", { left: 1, lives: 3 }, 3));
    expect(canvasElement.querySelector("[data-row][data-state=won] [data-life-pill]")).toBeNull();
    await picture(canvasElement);
  },
};

const RESET = sharedReset(2);
const RESET_GAUNTLET = sharedGauntlet(RESET)!;

export const Frame25iResetCard: Story = {
  name: "25i The Reset card",
  render: overlayFrame(RESET, "busy", undefined, {}, "en", OVERLAY_SETTINGS_DEFAULTS, () => h(OverlayResetCard, {
    reset: RESET_GAUNTLET.reset.lastReset!,
    line: RESET_GAUNTLET.line,
    language: "en",
  })),
  async play({ canvasElement }) {
    await restingCard(canvasElement);
    const card = within(canvasElement.querySelector<HTMLElement>("[data-reset-card]")!);
    expect(card.getByText(t("overlay.reset.title", { run: 4 }))).toBeVisible();
    expect(card.getByText(t("overlay.reset.game", { game: "Elden Ring" }))).toBeVisible();
    expect(card.getByText(t("overlay.reset.run", { run: 5, left: 5, lives: 5 }, 5))).toBeVisible();
    // The corner card behind it already shows Run 5
    expectLine(canvasElement, 5, 5, 5);
    // The Overlay announces nothing
    expect(within(canvasElement).queryByRole("status")).toBeNull();
    await picture(canvasElement);
  },
};
