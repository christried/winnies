import type { Meta, StoryObj } from "@storybook/vue3-vite";
import type { SharedWinnie } from "../../app/utils/shared-view";
import { expect, within } from "storybook/test";
import { h } from "vue";
import SharedSummary from "../../app/components/shared/shared-summary.vue";
import { sharedSummary } from "../../app/utils/shared-view";
import { finish, parkPointer } from "../support/component-checks";
import { stillLoops } from "../support/motion-play";
import { withMotionSurface } from "../support/motion-surface";
import { LONG_NAME } from "../support/run-fixtures";
import { SHARED_COMPLETE, SHARED_LONG, SHARED_PAUSED, SHARED_SAMPLE } from "../support/shared-fixtures";
import { OWNER } from "../support/shell-fixtures";
import { page } from "../support/ui-kit";

// The Shared View's summary (#435, frame 17b): "created dd.mm.yy", the name, the progress bar and line, the state pill
// and the Total Timer. No Owner name (#184) and no Winniebert. The clock stands still at the fixtures' start.

const meta = {
  title: "Shared/Summary",
  decorators: [withMotionSurface],
  parameters: {
    motion: { rate: 0.000001 },
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

/** A Winnie made the same day as the sample, never started, with no Challenges. */
const SHARED_EMPTY: SharedWinnie = {
  ...SHARED_SAMPLE,
  name: "Speedrun Saturday",
  totalAccumulatedSeconds: 0,
  totalRunningSince: null,
  challenges: [],
};

/**
 * The summary of a Winnie on a page.
 * @param title the page's heading
 * @param winnie the snapshot's Winnie
 * @param width the summary's width, in pixels
 * @returns the render function
 */
function summary(title: string, winnie: SharedWinnie, width = 1376) {
  const s = sharedSummary(winnie);
  return () => () => page(title, h("div", { style: `max-width:${width}px;padding-top:12px` }, [
    h(SharedSummary, {
      name: winnie.name,
      createdAt: winnie.createdAt,
      state: s.state,
      total: { accumulatedSeconds: winnie.totalAccumulatedSeconds, runningSince: winnie.totalRunningSince },
      won: s.won,
      challengeCount: s.count,
      runningCount: s.running,
    }),
  ]));
}

/**
 * Checks what every summary shows, and that nothing of the Owner and no Winniebert is on it.
 * @param canvasElement the story's canvas
 * @param winnie the Winnie on show
 * @param pill the state pill's word, or null for none
 * @param line the progress line
 */
function checkSummary(canvasElement: HTMLElement, winnie: SharedWinnie, pill: string | null, line: string) {
  const hero = canvasElement.querySelector<HTMLElement>("[data-hero]")!;
  const inHero = within(hero);
  expect(inHero.getByRole("heading", { level: 1, name: winnie.name })).toBeVisible();
  expect(inHero.getByText("created 03.10.26")).toBeVisible();
  expect(inHero.getByText(line)).toBeVisible();
  expect(inHero.getByRole("progressbar", { name: "Progress" })).toBeVisible();
  expect(inHero.getByRole("timer", { name: /^Total Timer/ })).toBeVisible();
  const pills = [
    ...hero.querySelectorAll<HTMLElement>("span[data-state]"),
  ].map(p => p.textContent.trim());
  expect(pills).toEqual(pill
    ? [pill]
    : []);
  expect(hero.querySelector("[data-winniebert]")).toBeNull();
  // The Workspace's stories' Owner: the snapshot carries no Owner, so the summary never names one.
  expect(hero.textContent).not.toContain(OWNER.name);
}

/**
 * Ends a summary's play: the progress bar's stripes stopped, as the server draws them.
 * @param canvasElement the story's canvas
 */
async function end(canvasElement: HTMLElement) {
  stillLoops(canvasElement);
  await parkPointer();
  await finish(canvasElement);
}

export const Running: Story = {
  render: summary("Shared View summary, running", SHARED_SAMPLE),
  async play({ canvasElement }) {
    checkSummary(canvasElement, SHARED_SAMPLE, "Running", "3 / 8 won · 38%");
    expect(canvasElement.querySelector("[role=timer]")).toHaveTextContent("14:32:07");
    await end(canvasElement);
  },
};

export const Paused: Story = {
  render: summary("Shared View summary, paused", SHARED_PAUSED),
  async play({ canvasElement }) {
    checkSummary(canvasElement, SHARED_PAUSED, "Paused", "3 / 8 won · 38%");
    await end(canvasElement);
  },
};

export const NotStarted: Story = {
  render: summary("Shared View summary, not started", SHARED_EMPTY),
  async play({ canvasElement }) {
    checkSummary(canvasElement, SHARED_EMPTY, null, "No Challenges yet");
    expect(canvasElement.querySelector("[role=timer]")).toHaveTextContent("00:00");
    await end(canvasElement);
  },
};

export const Complete: Story = {
  render: summary("Shared View summary, Complete", SHARED_COMPLETE),
  async play({ canvasElement }) {
    checkSummary(canvasElement, SHARED_COMPLETE, "Complete", "8 / 8 won · 100%");
    await end(canvasElement);
  },
};

// A name of the full 30 characters wraps, never cut (spec #432). At 720px it takes two lines.
export const LongName: Story = {
  render: summary("Shared View summary, long name", SHARED_LONG, 720),
  async play({ canvasElement }) {
    expect(LONG_NAME).toHaveLength(30);
    checkSummary(canvasElement, SHARED_LONG, "Running", "3 / 8 won · 38%");
    const name = within(canvasElement).getByRole("heading", { level: 1, name: LONG_NAME });
    const lineHeight = Number.parseFloat(getComputedStyle(name).lineHeight);
    expect(Math.round(name.getBoundingClientRect().height / lineHeight)).toBeGreaterThanOrEqual(2);
    expect(name.scrollWidth).toBeLessThanOrEqual(name.clientWidth);
    expect(getComputedStyle(name).textOverflow).not.toBe("ellipsis");
    await end(canvasElement);
  },
};
