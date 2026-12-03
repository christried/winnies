import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { expect, waitFor, within } from "storybook/test";
import { FATIGUE_STAGES } from "../../shared/utils/mood";
import { finish, parkPointer } from "../support/component-checks";
import { runningLoops, withMotion } from "../support/motion-play";
import { withMotionSurface } from "../support/motion-surface";
import { EMPTY_OVERLAY_WINNIE, LONG_NAMES_WINNIE, OVERLAY_GLOBALS, overlayFrame, SINGLE_PAGE_WINNIE } from "../support/overlay-frame";
import { holdStill } from "../support/winniebert-picture";

// The Overlay's corner card (#447): frames 18a, 18b and 18i (`18*-corner-light-card.jpg`), each a 1920 × 1080 browser
// source over the handoff's busy gameplay stand-in, 18b also over the bright and the dark one, and the Winnie with no
// Challenges, which has no frame (docs/design-deviations.md). Light and Broadcast whatever the toolbar says: shot in
// broadcast-light only (`.storybook/visual-variants.ts`).

const meta = {
  title: "Overlay/Card",
  decorators: [withMotionSurface],
  globals: OVERLAY_GLOBALS,
  parameters: {
    motion: { rate: 0.000001, reducedIsCalm: true },
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * The card on the page, light, at rest in its corner: its pose (#169) is gone once the surface is ready.
 * @param canvasElement the story's canvas
 * @returns the card that entered
 */
async function restingCard(canvasElement: HTMLElement) {
  expect(document.documentElement.dataset.theme).toBe("light");
  const card = canvasElement.querySelector<HTMLElement>("[data-pose=\"card-enter\"]")!;
  await waitFor(() => expect(getComputedStyle(card).animationName).toBe("none"));
  // B07 has landed: the bouncy entrance, or under reduced motion its calm fade.
  await Promise.all(card.getAnimations().map(a => a.finished));
  const box = canvasElement.querySelector<HTMLElement>("[data-overlay-card]")!.getBoundingClientRect();
  expect(box.width).toBe(660);
  expect(box.right).toBe(1920 - 48);
  expect(box.bottom).toBe(1080 - 48);
  return card;
}

/**
 * Leaves the frame as its picture should find it.
 * @param canvasElement the story's canvas
 */
async function picture(canvasElement: HTMLElement) {
  await parkPointer();
  holdStill(canvasElement);
  await finish(canvasElement);
}

/**
 * The checks of frame 18b, over any stand-in: the name, the Total, the pill and the five rows with their Faces and marks.
 * @param canvasElement the story's canvas
 */
async function singlePage(canvasElement: HTMLElement) {
  const canvas = within(canvasElement);
  await restingCard(canvasElement);
  expect(canvas.getByRole("heading", { name: "Kitty vs. the world" })).toBeVisible();
  expect(canvas.getByText("2 / 5 won")).toBeVisible();
  expect(canvas.getByRole("timer", { name: "Total Timer" })).toHaveAttribute("data-state", "running");
  const rows = canvas.getAllByRole("listitem");
  expect(rows.map(r => r.dataset.state)).toEqual([
    "running",
    "open",
    "open",
    "won",
    "won",
  ]);
  // No Win Condition and no Pinned word: Elden Ring is Pinned and its row says neither.
  expect(canvas.queryByText("Malenia, no summons")).toBeNull();
  expect(canvas.queryByText("Pinned")).toBeNull();
  // The running row's ring and Fatigue Face, the paused rows' Snooze, the Won rows' Won Faces and badges.
  const mood = (row: HTMLElement) => row.querySelector<HTMLElement>("[data-face]")!.dataset.mood;
  expect(rows[0]!.querySelector("[data-ring]")).not.toBeNull();
  expect(FATIGUE_STAGES).toContain(mood(rows[0]!));
  expect(mood(rows[1]!)).toBe("snooze");
  expect(["too-easy", "won", "finally"]).toContain(mood(rows[3]!));
  expect(rows[3]!.querySelector("[data-badge]")).not.toBeNull();
  expect(within(rows[1]!).getByText("87")).toBeVisible();
  expect(within(rows[1]!).getByText("/ 120")).toBeVisible();
  // One page: no dots.
  expect(canvasElement.querySelector("[data-page-dots]")).toBeNull();
}

export const Frame18aLoading: Story = {
  name: "18a Loading",
  render: overlayFrame(null),
  async play({ canvasElement, step }) {
    const canvas = within(canvasElement);
    await restingCard(canvasElement);
    const loading = canvas.getByRole("status");
    expect(loading).toHaveTextContent("Loading…");
    expect(loading).toHaveAttribute("aria-busy", "true");
    expect(canvas.queryByRole("heading")).toBeNull();

    await step("the skeleton shimmers and the spinner turns", () => withMotion("full", async () => {
      await waitFor(async () => expect((await runningLoops(canvasElement)).length).toBeGreaterThan(0));
    }));
    await step("under reduced motion nothing shimmers or spins", () => withMotion("reduce", async () => {
      await waitFor(async () => expect(await runningLoops(canvasElement)).toHaveLength(0));
    }));
    await picture(canvasElement);
  },
};

export const Frame18bSinglePage: Story = {
  name: "18b Single page",
  render: overlayFrame(SINGLE_PAGE_WINNIE),
  async play({ canvasElement }) {
    await singlePage(canvasElement);
    await picture(canvasElement);
  },
};

export const Frame18bSinglePageBright: Story = {
  name: "18b Single page, bright gameplay",
  render: overlayFrame(SINGLE_PAGE_WINNIE, "bright"),
  async play({ canvasElement }) {
    await singlePage(canvasElement);
    await picture(canvasElement);
  },
};

export const Frame18bSinglePageDark: Story = {
  name: "18b Single page, dark gameplay",
  render: overlayFrame(SINGLE_PAGE_WINNIE, "dark"),
  async play({ canvasElement }) {
    await singlePage(canvasElement);
    await picture(canvasElement);
  },
};

export const Frame18iLongGameNames: Story = {
  name: "18i Long game names",
  render: overlayFrame(LONG_NAMES_WINNIE),
  async play({ canvasElement }) {
    const canvas = within(canvasElement);
    await restingCard(canvasElement);
    expect(canvas.getByText("3 / 8 won")).toBeVisible();
    const rows = canvas.getAllByRole("listitem");
    expect(rows).toHaveLength(5);

    // A long game takes two lines and is cut; the timer and the Counter keep their width.
    const game = rows[0]!.querySelector<HTMLElement>("[data-game]")!;
    const lineHeight = Number.parseFloat(getComputedStyle(game).lineHeight);
    expect(Math.round(game.clientHeight / lineHeight)).toBe(2);
    expect(game.scrollHeight).toBeGreaterThan(game.clientHeight);
    for (const row of rows) {
      const counter = row.querySelector<HTMLElement>("[data-counter]");
      if (counter)
        expect(counter.scrollWidth).toBeLessThanOrEqual(counter.clientWidth);
      // Every slot of the 26px row timer keeps its 0.66em (a digit) or 0.34em (a colon).
      for (const slot of row.querySelectorAll<HTMLElement>("[role=\"timer\"] [data-pos]")) {
        expect(slot.getBoundingClientRect().width).toBeCloseTo(26 * (slot.textContent === ":"
          ? 0.34
          : 0.66), 1);
      }
    }

    // Celeste was never started: a muted 00:00.
    const celeste = canvas.getByRole("timer", { name: "Challenge Timer, Celeste" });
    expect(celeste).toHaveAttribute("data-state", "notStarted");
    expect(celeste.querySelector("[data-digits]")).toHaveTextContent("00:00");

    // Today's rotation until #448: two pages, two dots.
    expect(canvasElement.querySelector("[data-page-dots]")!.children).toHaveLength(2);
    await picture(canvasElement);
  },
};

export const NoChallenges: Story = {
  name: "No Challenges",
  render: overlayFrame(EMPTY_OVERLAY_WINNIE),
  async play({ canvasElement }) {
    const canvas = within(canvasElement);
    await restingCard(canvasElement);
    expect(canvas.getByRole("heading", { name: "Speedrun Saturday" })).toBeVisible();
    expect(canvas.getByText("No Challenges yet")).toBeVisible();
    expect(canvas.getByText("0 / 0 won")).toBeVisible();
    expect(canvas.getByRole("timer", { name: "Total Timer" }).querySelector("[data-digits]")).toHaveTextContent("00:00");
    expect(canvas.queryByRole("list")).toBeNull();
    await picture(canvasElement);
  },
};
